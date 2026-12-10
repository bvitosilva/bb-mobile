import type { Rng } from '../core/rng';
import { GAMES, getGame } from '../core/games';
import type { Lane } from '../core/types';
import { CODE_LETTERS, type ClientMsg, type ServerMsg, type StageName, type StageMsg } from './protocol';

/** How long a dropped player has to come back. */
export const RECONNECT_MS = 60_000;
export const IDLE_ROOM_MS = 10 * 60 * 1000;
/** 3 s flash card plus a margin so slow phones get the stage message in time. */
export const START_DELAY_MS = 3500;
/** How long after the stage ends we wait for a missing score before counting it as 0. */
export const SCORE_GRACE_MS = 5000;
/** Games whose taps must not be relayed live (they would reveal the opponent's answer). */
const HIDDEN_TAP_GAMES = new Set(['clock']);

export interface RoomDeps {
  now(): number;
  rng: Rng;
  send(playerId: string, msg: ServerMsg): void;
  /** Returns a function that cancels the timer. */
  setTimer(ms: number, fn: () => void): () => void;
  /** Most rooms at once; extra creates get server_full. Default: no limit. */
  maxRooms?: number;
}

interface Member {
  id: string;
  name: string;
  /** Set while the player is gone; cancels the 60 s timer when they return. */
  dropped?: { cancel: () => void };
}

interface Report {
  score: number;
  atMs: number;
  capped: boolean;
}

interface Stage {
  msg: StageMsg;
  reports: [Report | null, Report | null];
  cancelTimeout: () => void;
}

interface Room {
  code: string;
  members: Member[]; // index = lane, host is lane 0
  cancelIdle: () => void;
  /** lobby: waiting; stage: a round is running; result: showing the result. */
  phase: 'lobby' | 'stage' | 'result';
  stage: Stage | null;
  lastGameId: string | null;
  rematchVotes: Set<string>;
  lastResult: ServerMsg | null;
}

export function generateCode(rng: Rng): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += CODE_LETTERS[rng.int(0, CODE_LETTERS.length - 1)];
  return code;
}

/** Pure room logic: no sockets, no real clock. The server adapter feeds it parsed messages. */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly roomOf = new Map<string, Room>();
  private readonly known = new Set<string>();

  constructor(private readonly deps: RoomDeps) {}

  roomCount(): number {
    return this.rooms.size;
  }

  connect(playerId: string): void {
    this.known.add(playerId);
    const room = this.roomOf.get(playerId);
    const member = room?.members.find((m) => m.id === playerId);
    if (room && member?.dropped) this.restore(room, member);
  }

  disconnect(playerId: string): void {
    this.known.delete(playerId);
    const room = this.roomOf.get(playerId);
    if (!room) return;
    const lane = room.members.findIndex((m) => m.id === playerId);
    if (room.phase === 'lobby') return lane === 0 ? this.closeRoom(room) : this.removeMember(room, playerId);
    this.pause(room, room.members[lane]!, lane as Lane);
  }

  /** Someone dropped mid-game: freeze, tell the other player, and start the 60 s window. */
  private pause(room: Room, member: Member, lane: Lane): void {
    room.stage?.cancelTimeout();
    const cancel = this.deps.setTimer(RECONNECT_MS, () => this.giveUp(room, member, lane));
    member.dropped = { cancel };
    const other = room.members[1 - lane];
    if (other && !other.dropped) this.send(other.id, { t: 'opponent', state: 'paused' });
  }

  private restore(room: Room, member: Member): void {
    member.dropped?.cancel();
    delete member.dropped;
    this.touch(room);
    const other = room.members.find((m) => m !== member);
    if (other && !other.dropped) this.send(other.id, { t: 'opponent', state: 'back' });
    if (room.phase === 'stage' && room.stage && !room.members.some((m) => m.dropped)) {
      // Everyone is back: replay the round from its flash card so both phones stay in step.
      this.startStage(room, room.stage.msg.stage, room.stage.msg.gameId);
    } else if (room.phase === 'result' && room.lastResult) this.send(member.id, room.lastResult);
  }

  /** The 60 s ran out: a guest is removed (back to the lobby), a host closes the room. */
  private giveUp(room: Room, member: Member, lane: Lane): void {
    if (lane === 0) return this.closeRoom(room);
    room.stage?.cancelTimeout();
    room.stage = null;
    room.phase = 'lobby';
    room.rematchVotes.clear();
    const host = room.members[0];
    if (host && !host.dropped) this.send(host.id, { t: 'opponent', state: 'left' });
    this.removeMember(room, member.id);
  }

  private closeRoom(room: Room): void {
    for (const m of room.members) if (!m.dropped && this.known.has(m.id)) this.send(m.id, { t: 'closed' });
    for (const m of room.members) m.dropped?.cancel();
    this.deleteRoom(room);
  }

  handle(playerId: string, msg: ClientMsg): void {
    if (!this.known.has(playerId)) return;
    const room = this.roomOf.get(playerId);
    if (room) this.touch(room);
    switch (msg.t) {
      case 'ping':
        return this.send(playerId, { t: 'pong', c: msg.c, s: this.deps.now() });
      case 'create':
        return room ? this.error(playerId, 'bad_message') : this.create(playerId, msg.name);
      case 'join':
        return room ? this.error(playerId, 'bad_message') : this.join(playerId, msg.code, msg.name);
      default:
        if (!room) return this.error(playerId, 'bad_message');
        return this.handleInRoom(room, playerId, msg);
    }
  }

  private handleInRoom(room: Room, id: string, msg: ClientMsg): void {
    const lane = room.members.findIndex((m) => m.id === id) as Lane;
    const isHost = lane === 0;
    switch (msg.t) {
      case 'start': {
        if (!isHost) return this.error(id, 'not_host');
        if (room.phase !== 'lobby' || room.members.length < 2) return this.error(id, 'bad_message');
        if (!isKnownGame(msg.gameId)) return this.error(id, 'bad_message');
        return this.startStage(room, 'main', msg.gameId);
      }
      case 'rematch': {
        if (room.phase !== 'result') return this.error(id, 'bad_message');
        room.rematchVotes.add(id);
        if (room.rematchVotes.size < 2) return;
        return this.startStage(room, 'main', this.reshuffle(room));
      }
      case 'lobby': {
        if (!isHost) return this.error(id, 'not_host');
        if (room.phase !== 'result') return this.error(id, 'bad_message');
        room.phase = 'lobby';
        room.rematchVotes.clear();
        return this.broadcastRoom(room);
      }
      case 'tap': {
        const st = room.stage;
        if (room.phase !== 'stage' || !st || HIDDEN_TAP_GAMES.has(st.msg.gameId)) return;
        const other = room.members[1 - lane];
        if (other) this.send(other.id, { t: 'opponentTap', x: msg.x, y: msg.y, ms: Math.min(msg.ms, st.msg.durationMs) });
        return;
      }
      case 'score':
        return this.report(room, lane, id, msg);
      default:
        return;
    }
  }

  private reshuffle(room: Room): string {
    const pool = GAMES.filter((g) => g.id !== room.lastGameId);
    return pool[this.deps.rng.int(0, pool.length - 1)]!.id;
  }

  private startStage(room: Room, stage: StageName, gameId: string): void {
    const def = getGame(gameId);
    const msg: StageMsg = {
      t: 'stage',
      stage,
      gameId,
      seed: this.deps.rng.int(1, 0x7fffffff),
      startAt: this.deps.now() + START_DELAY_MS,
      durationMs: def.durationMs,
    };
    room.phase = 'stage';
    room.rematchVotes.clear();
    if (stage === 'main') room.lastGameId = gameId;
    const cancelTimeout = this.deps.setTimer(START_DELAY_MS + def.durationMs + SCORE_GRACE_MS, () => this.resolve(room));
    room.stage = { msg, reports: [null, null], cancelTimeout };
    for (const m of room.members) this.send(m.id, msg);
  }

  private report(room: Room, lane: Lane, id: string, msg: Extract<ClientMsg, { t: 'score' }>): void {
    const st = room.stage;
    if (room.phase !== 'stage' || !st || st.msg.stage !== msg.stage || st.reports[lane]) return this.error(id, 'bad_score');
    if (msg.score > getGame(st.msg.gameId).scoreCap) return this.error(id, 'bad_score');
    st.reports[lane] = { score: msg.score, atMs: Math.min(msg.atMs, st.msg.durationMs), capped: msg.capped };
    const other = room.members[1 - lane];
    if (st.reports[1 - lane]) return this.resolve(room);
    if (msg.capped && other) this.send(other.id, { t: 'end', stage: msg.stage });
  }

  /** Both scores are in (or the grace period ran out): decide the stage. */
  private resolve(room: Room): void {
    const st = room.stage;
    if (!st || room.phase !== 'stage') return;
    st.cancelTimeout();
    const missing: Report = { score: 0, atMs: st.msg.durationMs, capped: false };
    const [a, b] = [st.reports[0] ?? missing, st.reports[1] ?? missing];
    let winner: Lane | 'draw' | null = a.score > b.score ? 0 : b.score > a.score ? 1 : null;
    if (winner === null && st.msg.stage === 'main' && a.capped && b.capped && a.atMs !== b.atMs) winner = a.atMs < b.atMs ? 0 : 1;
    if (winner === null) {
      if (st.msg.stage === 'main') return this.startStage(room, 'tiebreak', 'mash');
      winner = 'draw';
    }
    room.phase = 'result';
    room.stage = null;
    const result: ServerMsg = { t: 'result', winner, scores: [a.score, b.score], tiebreak: st.msg.stage === 'tiebreak' };
    room.lastResult = result;
    for (const m of room.members) this.send(m.id, result);
  }

  private create(id: string, name: string): void {
    if (this.rooms.size >= (this.deps.maxRooms ?? Infinity)) return this.error(id, 'server_full');
    let code = generateCode(this.deps.rng);
    while (this.rooms.has(code)) code = generateCode(this.deps.rng);
    const room: Room = { code, members: [{ id, name }], cancelIdle: () => {}, phase: 'lobby', stage: null, lastGameId: null, rematchVotes: new Set(), lastResult: null };
    this.rooms.set(code, room);
    this.roomOf.set(id, room);
    this.touch(room);
    this.send(id, { t: 'created', code, lane: 0 });
  }

  private join(id: string, code: string, name: string): void {
    const room = this.rooms.get(code);
    if (!room) return this.error(id, 'no_room');
    if (room.members.length >= 2) return this.error(id, 'room_full');
    room.members.push({ id, name });
    this.roomOf.set(id, room);
    this.touch(room);
    this.send(id, { t: 'joined', code, lane: 1 });
    this.broadcastRoom(room);
  }

  private removeMember(room: Room, id: string): void {
    room.members = room.members.filter((m) => m.id !== id);
    this.roomOf.delete(id);
    if (room.members.length === 0) return this.deleteRoom(room);
    this.broadcastRoom(room);
  }

  private deleteRoom(room: Room): void {
    room.cancelIdle();
    this.rooms.delete(room.code);
    for (const m of room.members) this.roomOf.delete(m.id);
  }

  private touch(room: Room): void {
    room.cancelIdle();
    room.cancelIdle = this.deps.setTimer(IDLE_ROOM_MS, () => this.deleteRoom(room));
  }

  private broadcastRoom(room: Room): void {
    const players = room.members.map((m) => ({ name: m.name }));
    for (const m of room.members) this.send(m.id, { t: 'room', players });
  }

  private send(id: string, msg: ServerMsg): void {
    this.deps.send(id, msg);
  }

  private error(id: string, code: Extract<ServerMsg, { t: 'error' }>['code']): void {
    this.send(id, { t: 'error', code });
  }
}

function isKnownGame(id: string): boolean {
  try {
    getGame(id);
    return id !== 'mash';
  } catch {
    return false;
  }
}

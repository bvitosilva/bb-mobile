import { getGame } from '../core/games';
import { INTRO_MS, Match, type MatchResult } from '../core/match';
import type { Lane, TapInput } from '../core/types';
import type { ClientMsg, ErrorCode, ServerMsg } from './protocol';
import { RemoteOpponent, ServerVerdict } from './online';

export type SessionState = 'idle' | 'lobby' | 'playing' | 'result' | 'closed';

export interface SessionOptions {
  name: string;
  send(msg: ClientMsg): void;
  /** Server time as a time on this phone's clock (NetClient.localTime). */
  localTime(serverTime: number): number;
}

/**
 * One phone's view of an online room: lobby, then a Match per stage, driven by server messages.
 * The UI reads its public fields and calls step() every frame.
 */
export class OnlineSession {
  state: SessionState = 'idle';
  code: string | null = null;
  lane: Lane = 0;
  players: string[] = [];
  match: Match | null = null;
  result: MatchResult | null = null;
  paused = false;
  error: ErrorCode | null = null;
  private remote = new RemoteOpponent(1);
  private verdict: ServerVerdict | null = null;
  /** Local time at which the flash card should begin so the "go" lines up on both phones. */
  private beginAt = 0;

  constructor(private readonly opts: SessionOptions) {}

  create(): void {
    this.opts.send({ t: 'create', name: this.opts.name });
  }
  join(code: string): void {
    this.opts.send({ t: 'join', code, name: this.opts.name });
  }
  /** Host only. */
  start(gameId: string): void {
    this.opts.send({ t: 'start', gameId });
  }
  rematch(): void {
    this.opts.send({ t: 'rematch' });
  }
  /** Host only. */
  toLobby(): void {
    this.opts.send({ t: 'lobby' });
  }

  handle(msg: ServerMsg): void {
    switch (msg.t) {
      case 'created':
      case 'joined':
        this.code = msg.code;
        this.lane = msg.lane;
        this.remote = new RemoteOpponent((1 - msg.lane) as Lane);
        this.state = 'lobby';
        return;
      case 'room':
        this.players = msg.players.map((p) => p.name);
        if (this.state === 'result' || this.state === 'playing') this.toLobbyState();
        return;
      case 'stage':
        return this.onStage(msg);
      case 'opponentTap':
        this.remote.push(msg);
        return;
      case 'end':
        this.match?.endRound();
        return;
      case 'result':
        this.verdict?.onResult(msg);
        return;
      case 'opponent':
        this.paused = msg.state === 'paused';
        if (msg.state === 'left') this.toLobbyState();
        return;
      case 'closed':
        this.state = 'closed';
        this.match = null;
        return;
      case 'error':
        this.error = msg.code;
        return;
      default:
        return;
    }
  }

  private toLobbyState(): void {
    this.state = 'lobby';
    this.match = null;
    this.result = null;
    this.paused = false;
  }

  private onStage(msg: Extract<ServerMsg, { t: 'stage' }>): void {
    if (msg.stage === 'tiebreak') return this.verdict?.onTiebreak();
    const verdict = new ServerVerdict((r) => this.opts.send({ t: 'score', ...r }), this.lane);
    this.verdict = verdict;
    this.paused = false;
    this.result = null;
    this.state = 'playing';
    this.beginAt = this.opts.localTime(msg.startAt) - INTRO_MS;
    this.match = new Match(getGame(msg.gameId), {
      seed: msg.seed,
      difficulty: 'normal',
      localLane: this.lane,
      opponents: (_def, stage) => {
        if (stage === 'tiebreak') this.remote = new RemoteOpponent((1 - this.lane) as Lane);
        return this.remote;
      },
      verdict,
    });
  }

  /** Advance one fixed step (call every 16 ms with this step's local taps and the local clock). */
  step(localTaps: readonly TapInput[], nowLocal: number): void {
    const m = this.match;
    if (!m || this.paused || this.state !== 'playing' || nowLocal < this.beginAt) return;
    if (m.phase === 'play' || m.phase === 'tiebreak') {
      const ms = m.activeDef.durationMs - m.timeLeftMs;
      for (const t of localTaps) if (t.lane === this.lane) this.opts.send({ t: 'tap', x: t.x, y: t.y, ms });
    }
    m.step(localTaps);
    if (m.result) {
      this.result = m.result;
      this.state = 'result';
    }
  }
}

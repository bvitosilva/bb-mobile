import type { Lane } from '../core/types';

export const MAX_MESSAGE_BYTES = 2048;
/** Room code alphabet: no I, O or L (they look like 1 and 0). */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_RE = new RegExp(`^[${CODE_LETTERS}]{4}$`);
export const isValidCode = (code: string): boolean => CODE_RE.test(code);

export interface PlayerInfo {
  name: string;
}

export type StageName = 'main' | 'tiebreak';

export type ClientMsg =
  | { t: 'create'; name: string }
  | { t: 'join'; code: string; name: string }
  | { t: 'start'; gameId: string }
  | { t: 'tap'; x: number; y: number; ms: number }
  /** atMs: ms of play since the go signal when this phone finished (cap reached or timer end). */
  | { t: 'score'; stage: StageName; score: number; atMs: number; capped: boolean }
  | { t: 'ping'; c: number }
  | { t: 'rematch' }
  | { t: 'lobby' };

export interface StageMsg {
  t: 'stage';
  stage: StageName;
  gameId: string;
  seed: number;
  /** Server clock, ms. Everyone starts the 3 s flash card here. */
  startAt: number;
  durationMs: number;
}

export const ERROR_CODES = ['bad_message', 'no_room', 'room_full', 'not_host', 'bad_score', 'rate_limited', 'server_full'] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type ServerMsg =
  | { t: 'created'; code: string; lane: Lane }
  | { t: 'joined'; code: string; lane: Lane }
  | { t: 'room'; players: PlayerInfo[] }
  /** The round is over for everyone (the other phone hit the cap): report your score now. */
  | { t: 'end'; stage: StageName }
  | StageMsg
  | { t: 'opponentTap'; x: number; y: number; ms: number }
  | { t: 'result'; winner: Lane | 'draw'; scores: [number, number]; tiebreak: boolean }
  | { t: 'opponent'; state: 'left' | 'paused' | 'back' }
  /** The room is gone (the host left for good): everyone goes back to the title screen. */
  | { t: 'closed' }
  | { t: 'pong'; c: number; s: number }
  | { t: 'error'; code: ErrorCode };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const unit = (v: unknown): v is number => num(v) && v >= 0 && v <= 1;
const GAME_ID_RE = /^[a-z]{1,16}$/;
const NAME_RE = /^[A-Za-z0-9-]{1,20}$/;
const name = (v: unknown): v is string => typeof v === 'string' && NAME_RE.test(v);
const whole = (v: unknown): v is number => num(v) && Number.isInteger(v) && v >= 0;

/** Parse and validate one raw client message. Anything off returns null. */
export function parseClientMessage(raw: string): ClientMsg | null {
  // UTF-8 is at least one byte per character, so a long string is rejected without encoding it
  if (raw.length > MAX_MESSAGE_BYTES || new TextEncoder().encode(raw).length > MAX_MESSAGE_BYTES) return null;
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(m)) return null;
  switch (m.t) {
    case 'create':
      return name(m.name) ? { t: 'create', name: m.name } : null;
    case 'rematch':
      return { t: 'rematch' };
    case 'lobby':
      return { t: 'lobby' };
    case 'join': {
      const code = typeof m.code === 'string' ? m.code.toUpperCase() : '';
      return isValidCode(code) && name(m.name) ? { t: 'join', code, name: m.name } : null;
    }
    case 'start':
      return typeof m.gameId === 'string' && GAME_ID_RE.test(m.gameId) ? { t: 'start', gameId: m.gameId } : null;
    case 'tap':
      return unit(m.x) && unit(m.y) && num(m.ms) && m.ms >= 0 ? { t: 'tap', x: m.x, y: m.y, ms: m.ms } : null;
    case 'score':
      return (m.stage === 'main' || m.stage === 'tiebreak') && whole(m.score) && whole(m.atMs) && typeof m.capped === 'boolean'
        ? { t: 'score', stage: m.stage, score: m.score, atMs: m.atMs, capped: m.capped }
        : null;
    case 'ping':
      return num(m.c) ? { t: 'ping', c: m.c } : null;
    default:
      return null;
  }
}

const lane = (v: unknown): v is Lane => v === 0 || v === 1;
const stageName = (v: unknown): v is StageName => v === 'main' || v === 'tiebreak';

/** Parse one raw server message on the client. The server is trusted less than you'd think (typos, old versions). */
export function parseServerMessage(raw: string): ServerMsg | null {
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(m)) return null;
  switch (m.t) {
    case 'created':
    case 'joined':
      return typeof m.code === 'string' && isValidCode(m.code) && lane(m.lane) ? { t: m.t, code: m.code, lane: m.lane } : null;
    case 'room': {
      const ps = m.players;
      if (!Array.isArray(ps) || ps.length > 2) return null;
      const players: PlayerInfo[] = [];
      for (const p of ps) {
        if (!isObj(p) || typeof p.name !== 'string') return null;
        players.push({ name: p.name });
      }
      return { t: 'room', players };
    }
    case 'end':
      return stageName(m.stage) ? { t: 'end', stage: m.stage } : null;
    case 'stage':
      return stageName(m.stage) && typeof m.gameId === 'string' && GAME_ID_RE.test(m.gameId) && whole(m.seed) && num(m.startAt) && whole(m.durationMs)
        ? { t: 'stage', stage: m.stage, gameId: m.gameId, seed: m.seed, startAt: m.startAt, durationMs: m.durationMs }
        : null;
    case 'opponentTap':
      return unit(m.x) && unit(m.y) && num(m.ms) ? { t: 'opponentTap', x: m.x, y: m.y, ms: m.ms } : null;
    case 'result': {
      const sc = m.scores;
      const okScores = Array.isArray(sc) && sc.length === 2 && whole(sc[0]) && whole(sc[1]);
      return (lane(m.winner) || m.winner === 'draw') && okScores && typeof m.tiebreak === 'boolean'
        ? { t: 'result', winner: m.winner, scores: [sc[0] as number, sc[1] as number], tiebreak: m.tiebreak }
        : null;
    }
    case 'opponent':
      return m.state === 'left' || m.state === 'paused' || m.state === 'back' ? { t: 'opponent', state: m.state } : null;
    case 'closed':
      return { t: 'closed' };
    case 'pong':
      return num(m.c) && num(m.s) ? { t: 'pong', c: m.c, s: m.s } : null;
    case 'error':
      return (ERROR_CODES as readonly unknown[]).includes(m.code) ? { t: 'error', code: m.code as ErrorCode } : null;
    default:
      return null;
  }
}

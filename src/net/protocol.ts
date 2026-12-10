import type { Lane } from '../core/types';

export const MAX_MESSAGE_BYTES = 2048;
/** Room code alphabet: no I, O or L (they look like 1 and 0). */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_RE = new RegExp(`^[${CODE_LETTERS}]{4}$`);
export const isValidCode = (code: string): boolean => CODE_RE.test(code);

export type StageName = 'main' | 'tiebreak';

export type ClientMsg =
  | { t: 'create' }
  | { t: 'join'; code: string }
  | { t: 'start'; gameId: string }
  | { t: 'tap'; x: number; y: number; ms: number }
  | { t: 'score'; stage: StageName; score: number }
  | { t: 'ping'; c: number }
  | { t: 'rematch' };

export interface StageMsg {
  t: 'stage';
  stage: StageName;
  gameId: string;
  seed: number;
  /** Server clock, ms. Everyone starts the 3 s flash card here. */
  startAt: number;
  durationMs: number;
}

export type ErrorCode = 'bad_message' | 'no_room' | 'room_full' | 'not_host' | 'bad_score' | 'rate_limited';

export type ServerMsg =
  | { t: 'created'; code: string; lane: Lane }
  | { t: 'joined'; code: string; lane: Lane }
  | { t: 'room'; players: 1 | 2 }
  | StageMsg
  | { t: 'opponentTap'; x: number; y: number; ms: number }
  | { t: 'result'; winner: Lane | 'draw'; scores: [number, number]; tiebreak: boolean }
  | { t: 'opponent'; state: 'left' | 'paused' | 'back' }
  | { t: 'pong'; c: number; s: number }
  | { t: 'error'; code: ErrorCode };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const unit = (v: unknown): v is number => num(v) && v >= 0 && v <= 1;
const GAME_ID_RE = /^[a-z]{1,16}$/;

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
      return { t: 'create' };
    case 'rematch':
      return { t: 'rematch' };
    case 'join': {
      const code = typeof m.code === 'string' ? m.code.toUpperCase() : '';
      return isValidCode(code) ? { t: 'join', code } : null;
    }
    case 'start':
      return typeof m.gameId === 'string' && GAME_ID_RE.test(m.gameId) ? { t: 'start', gameId: m.gameId } : null;
    case 'tap':
      return unit(m.x) && unit(m.y) && num(m.ms) && m.ms >= 0 ? { t: 'tap', x: m.x, y: m.y, ms: m.ms } : null;
    case 'score':
      return (m.stage === 'main' || m.stage === 'tiebreak') && num(m.score) && Number.isInteger(m.score) && m.score >= 0
        ? { t: 'score', stage: m.stage, score: m.score }
        : null;
    case 'ping':
      return num(m.c) ? { t: 'ping', c: m.c } : null;
    default:
      return null;
  }
}

import { describe, expect, it } from 'vitest';
import { CODE_LETTERS, isValidCode, MAX_MESSAGE_BYTES, parseClientMessage, parseServerMessage, type ServerMsg } from '../src/net/protocol';

const j = (o: unknown) => JSON.stringify(o);

describe('parseClientMessage', () => {
  it('accepts every valid message type', () => {
    expect(parseClientMessage(j({ t: 'create', name: 'Penantang-5780' }))).toEqual({ t: 'create', name: 'Penantang-5780' });
    expect(parseClientMessage(j({ t: 'join', code: 'ABCD', name: 'Ilham' }))).toEqual({ t: 'join', code: 'ABCD', name: 'Ilham' });
    expect(parseClientMessage(j({ t: 'start', gameId: 'balloon' }))).toEqual({ t: 'start', gameId: 'balloon' });
    expect(parseClientMessage(j({ t: 'tap', x: 0.5, y: 0.25, ms: 1200 }))).toEqual({ t: 'tap', x: 0.5, y: 0.25, ms: 1200 });
    expect(parseClientMessage(j({ t: 'score', stage: 'main', score: 12, atMs: 8000, capped: true }))).toEqual({ t: 'score', stage: 'main', score: 12, atMs: 8000, capped: true });
    expect(parseClientMessage(j({ t: 'score', stage: 'tiebreak', score: 0, atMs: 5000, capped: false }))).toEqual({ t: 'score', stage: 'tiebreak', score: 0, atMs: 5000, capped: false });
    expect(parseClientMessage(j({ t: 'ping', c: 7 }))).toEqual({ t: 'ping', c: 7 });
    expect(parseClientMessage(j({ t: 'rematch' }))).toEqual({ t: 'rematch' });
    expect(parseClientMessage(j({ t: 'lobby' }))).toEqual({ t: 'lobby' });
  });

  it('upper-cases the join code', () => {
    expect(parseClientMessage(j({ t: 'join', code: 'abcd', name: 'Ani' }))).toEqual({ t: 'join', code: 'ABCD', name: 'Ani' });
  });

  it('rejects non-JSON, non-objects, arrays and null', () => {
    for (const raw of ['', 'nope', '{', '42', '"create"', 'null', '[]', '[{"t":"create"}]']) expect(parseClientMessage(raw), raw).toBeNull();
  });

  it('rejects unknown types and a missing type', () => {
    expect(parseClientMessage(j({ t: 'hack' }))).toBeNull();
    expect(parseClientMessage(j({}))).toBeNull();
    expect(parseClientMessage(j({ t: 5 }))).toBeNull();
  });

  it('rejects messages over 2048 bytes (measured in bytes, not characters)', () => {
    expect(MAX_MESSAGE_BYTES).toBe(2048);
    expect(parseClientMessage(j({ t: 'start', gameId: 'x'.repeat(2100) }))).toBeNull();
    // 1000 two-byte characters inside a valid message are over the limit once encoded
    expect(parseClientMessage(j({ t: 'start', gameId: 'é'.repeat(1100) }))).toBeNull();
  });

  it('rejects missing, wrongly typed and non-finite fields', () => {
    expect(parseClientMessage(j({ t: 'join', name: 'Ani' }))).toBeNull();
    expect(parseClientMessage(j({ t: 'create' }))).toBeNull(); // name is required
    expect(parseClientMessage(j({ t: 'start', gameId: 5 }))).toBeNull();
    expect(parseClientMessage(j({ t: 'tap', x: 'a', y: 0, ms: 0 }))).toBeNull();
    expect(parseClientMessage('{"t":"score","stage":"main","score":1e999,"atMs":0,"capped":false}')).toBeNull(); // Infinity
    expect(parseClientMessage(j({ t: 'score', stage: 'main', score: null, atMs: 0, capped: false }))).toBeNull();
    expect(parseClientMessage(j({ t: 'score', stage: 'final', score: 3, atMs: 0, capped: false }))).toBeNull();
    expect(parseClientMessage(j({ t: 'ping', c: 'x' }))).toBeNull();
  });

  it('rejects scores that are negative or not whole numbers', () => {
    expect(parseClientMessage(j({ t: 'score', stage: 'main', score: -1, atMs: 0, capped: false }))).toBeNull();
    expect(parseClientMessage(j({ t: 'score', stage: 'main', score: 1.5, atMs: 0, capped: false }))).toBeNull();
  });

  it('score needs a whole atMs >= 0 and a boolean capped', () => {
    const base = { t: 'score', stage: 'main', score: 3 };
    for (const extra of [{}, { atMs: 5 }, { capped: true }, { atMs: -1, capped: true }, { atMs: 1.5, capped: true }, { atMs: 5, capped: 'yes' }])
      expect(parseClientMessage(j({ ...base, ...extra })), j(extra)).toBeNull();
  });

  it('names are 1-20 characters of letters, digits and dash', () => {
    for (const name of ['A', 'Penantang-5780', 'x'.repeat(20)]) expect(parseClientMessage(j({ t: 'create', name }))).not.toBeNull();
    for (const name of ['', 'x'.repeat(21), 'a b', '<b>', 'é', 5, null]) expect(parseClientMessage(j({ t: 'create', name })), String(name)).toBeNull();
  });

  it('rejects taps outside the lane (x, y must be within 0..1) and negative times', () => {
    expect(parseClientMessage(j({ t: 'tap', x: 1.2, y: 0.5, ms: 5 }))).toBeNull();
    expect(parseClientMessage(j({ t: 'tap', x: 0.5, y: -0.1, ms: 5 }))).toBeNull();
    expect(parseClientMessage(j({ t: 'tap', x: 0.5, y: 0.5, ms: -5 }))).toBeNull();
  });

  it('rejects an odd game id (only short lowercase letters)', () => {
    expect(parseClientMessage(j({ t: 'start', gameId: '../etc' }))).toBeNull();
    expect(parseClientMessage(j({ t: 'start', gameId: '' }))).toBeNull();
  });
});

describe('room codes', () => {
  it('uses 23 letters without I, O or L', () => {
    expect(CODE_LETTERS).toHaveLength(23);
    for (const bad of 'IOL') expect(CODE_LETTERS).not.toContain(bad);
  });
  it('accepts exactly 4 allowed letters', () => {
    expect(isValidCode('ABCD')).toBe(true);
    for (const bad of ['ABC', 'ABCDE', 'ABCI', 'AB1D', '', 'abcd']) expect(isValidCode(bad), bad).toBe(false);
  });
  it('a join with an invalid code is rejected', () => {
    for (const code of ['ABC', 'ABCI', 'AB D', '1234', 'ABCDE']) expect(parseClientMessage(j({ t: 'join', code, name: 'Ani' })), code).toBeNull();
  });
});

describe('parseServerMessage', () => {
  const ok: ServerMsg[] = [
    { t: 'created', code: 'ABCD', lane: 0 },
    { t: 'joined', code: 'ABCD', lane: 1 },
    { t: 'room', players: [{ name: 'Ani' }, { name: 'Budi' }] },
    { t: 'end', stage: 'main' },
    { t: 'stage', stage: 'tiebreak', gameId: 'mash', seed: 5, startAt: 100, durationMs: 5000 },
    { t: 'opponentTap', x: 0.1, y: 0.2, ms: 30 },
    { t: 'result', winner: 'draw', scores: [1, 1], tiebreak: true },
    { t: 'opponent', state: 'paused' },
    { t: 'closed' },
    { t: 'pong', c: 1, s: 2 },
    { t: 'error', code: 'no_room' },
  ];
  it('round-trips every server message', () => {
    for (const m of ok) expect(parseServerMessage(JSON.stringify(m)), m.t).toEqual(m);
  });
  it('rejects junk, unknown types and wrong fields', () => {
    for (const raw of ['', 'x', '[]', '{"t":"nope"}', '{"t":"created","code":"ABCD","lane":2}', '{"t":"result","winner":3,"scores":[1,2],"tiebreak":false}', '{"t":"room","players":[{"name":5}]}', '{"t":"error","code":"boom"}'])
      expect(parseServerMessage(raw), raw).toBeNull();
  });
});

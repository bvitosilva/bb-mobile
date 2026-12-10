import { describe, expect, it } from 'vitest';
import { CODE_LETTERS, isValidCode, MAX_MESSAGE_BYTES, parseClientMessage } from '../src/net/protocol';

const j = (o: unknown) => JSON.stringify(o);

describe('parseClientMessage', () => {
  it('accepts every valid message type', () => {
    expect(parseClientMessage(j({ t: 'create' }))).toEqual({ t: 'create' });
    expect(parseClientMessage(j({ t: 'join', code: 'ABCD' }))).toEqual({ t: 'join', code: 'ABCD' });
    expect(parseClientMessage(j({ t: 'start', gameId: 'balloon' }))).toEqual({ t: 'start', gameId: 'balloon' });
    expect(parseClientMessage(j({ t: 'tap', x: 0.5, y: 0.25, ms: 1200 }))).toEqual({ t: 'tap', x: 0.5, y: 0.25, ms: 1200 });
    expect(parseClientMessage(j({ t: 'score', stage: 'main', score: 12 }))).toEqual({ t: 'score', stage: 'main', score: 12 });
    expect(parseClientMessage(j({ t: 'score', stage: 'tiebreak', score: 0 }))).toEqual({ t: 'score', stage: 'tiebreak', score: 0 });
    expect(parseClientMessage(j({ t: 'ping', c: 7 }))).toEqual({ t: 'ping', c: 7 });
    expect(parseClientMessage(j({ t: 'rematch' }))).toEqual({ t: 'rematch' });
  });

  it('upper-cases the join code', () => {
    expect(parseClientMessage(j({ t: 'join', code: 'abcd' }))).toEqual({ t: 'join', code: 'ABCD' });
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
    expect(parseClientMessage(j({ t: 'join' }))).toBeNull();
    expect(parseClientMessage(j({ t: 'start', gameId: 5 }))).toBeNull();
    expect(parseClientMessage(j({ t: 'tap', x: 'a', y: 0, ms: 0 }))).toBeNull();
    expect(parseClientMessage('{"t":"score","stage":"main","score":1e999}')).toBeNull(); // Infinity
    expect(parseClientMessage(j({ t: 'score', stage: 'main', score: null }))).toBeNull();
    expect(parseClientMessage(j({ t: 'score', stage: 'final', score: 3 }))).toBeNull();
    expect(parseClientMessage(j({ t: 'ping', c: 'x' }))).toBeNull();
  });

  it('rejects scores that are negative or not whole numbers', () => {
    expect(parseClientMessage(j({ t: 'score', stage: 'main', score: -1 }))).toBeNull();
    expect(parseClientMessage(j({ t: 'score', stage: 'main', score: 1.5 }))).toBeNull();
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
    for (const code of ['ABC', 'ABCI', 'AB D', '1234', 'ABCDE']) expect(parseClientMessage(j({ t: 'join', code })), code).toBeNull();
  });
});

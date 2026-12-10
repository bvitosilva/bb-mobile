import { describe, expect, it } from 'vitest';
import type { ClientMsg, ServerMsg } from '../src/net/protocol';
import { RoomManager } from '../src/net/rooms';
import { Rng } from '../src/core/rng';

function setup() {
  let t = 1000;
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const sent: Record<string, ServerMsg[]> = { a: [], b: [] };
  const rm = new RoomManager({
    now: () => t,
    rng: new Rng(7),
    send: (id, m) => (sent[id] ??= []).push(m),
    setTimer: (ms, fn) => {
      const e = { at: t + ms, fn, live: true };
      timers.push(e);
      return () => (e.live = false);
    },
  });
  const advance = (ms: number) => {
    t += ms;
    for (const e of [...timers]) if (e.live && e.at <= t) ((e.live = false), e.fn());
  };
  rm.connect('a');
  rm.connect('b');
  rm.handle('a', { t: 'create', name: 'Ani' });
  const created = sent.a?.find((m) => m.t === 'created');
  rm.handle('b', { t: 'join', code: (created as { code: string }).code, name: 'Budi' });
  const send = (id: 'a' | 'b', m: ClientMsg) => rm.handle(id, m);
  const of = (id: 'a' | 'b', type: ServerMsg['t']) => (sent[id] ?? []).filter((m) => m.t === type);
  const last = (id: 'a' | 'b') => (sent[id] ?? []).at(-1);
  const stage = (id: 'a' | 'b') => of(id, 'stage').at(-1) as Extract<ServerMsg, { t: 'stage' }>;
  const score = (id: 'a' | 'b', n: number, atMs = 9000, capped = false, st: 'main' | 'tiebreak' = 'main') =>
    send(id, { t: 'score', stage: st, score: n, atMs, capped });
  return { rm, send, of, last, stage, score, advance, sent, now: () => t };
}

describe('stage flow', () => {
  it('only the host can start, and only with two players', () => {
    const s = setup();
    s.send('b', { t: 'start', gameId: 'balloon' });
    expect(s.last('b')).toEqual({ t: 'error', code: 'not_host' });
    s.send('a', { t: 'start', gameId: 'balloon' });
    expect(s.of('a', 'stage')).toHaveLength(1);
  });

  it('start with one player is bad_message', () => {
    const s = setup();
    s.rm.disconnect('b');
    s.send('a', { t: 'start', gameId: 'balloon' });
    expect(s.last('a')).toEqual({ t: 'error', code: 'bad_message' });
  });

  it('both get the same stage with startAt = now + 3500', () => {
    const s = setup();
    const now = s.now();
    s.send('a', { t: 'start', gameId: 'balloon' });
    expect(s.stage('a')).toEqual(s.stage('b'));
    expect(s.stage('a')).toMatchObject({ stage: 'main', gameId: 'balloon', startAt: now + 3500, durationMs: 10000 });
  });

  it('the higher score wins and nobody gets a tie-breaker', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.score('a', 3);
    expect(s.of('a', 'result')).toHaveLength(0);
    s.score('b', 5);
    expect(s.of('a', 'result')).toEqual([{ t: 'result', winner: 1, scores: [3, 5], tiebreak: false }]);
    expect(s.of('b', 'result')).toEqual(s.of('a', 'result'));
    expect(s.of('a', 'stage')).toHaveLength(1);
  });

  it('a capped score tells the other phone the round has ended', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.score('a', 6, 7000, true);
    expect(s.of('b', 'end')).toEqual([{ t: 'end', stage: 'main' }]);
    expect(s.of('a', 'end')).toHaveLength(0);
    s.score('b', 4);
    expect(s.of('a', 'result')[0]).toMatchObject({ winner: 0, scores: [6, 4] });
  });

  it('when both are capped the smaller atMs wins', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.score('a', 6, 7500, true);
    s.score('b', 6, 7100, true);
    expect(s.of('a', 'result')[0]).toMatchObject({ winner: 1, scores: [6, 6], tiebreak: false });
  });

  it('equal scores start a mash tie-breaker, equal again is a draw', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.score('a', 3);
    s.score('b', 3);
    expect(s.of('a', 'result')).toHaveLength(0);
    expect(s.stage('a')).toMatchObject({ stage: 'tiebreak', gameId: 'mash', durationMs: 5000 });
    s.score('a', 40, 5000, false, 'tiebreak');
    s.score('b', 40, 5000, false, 'tiebreak');
    expect(s.of('a', 'result')).toEqual([{ t: 'result', winner: 'draw', scores: [40, 40], tiebreak: true }]);
  });

  it('a tie-breaker can be won', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.score('a', 2);
    s.score('b', 2);
    s.score('a', 30, 5000, false, 'tiebreak');
    s.score('b', 44, 5000, false, 'tiebreak');
    expect(s.of('a', 'result')[0]).toMatchObject({ winner: 1, scores: [30, 44], tiebreak: true });
  });

  it('rejects out of range, duplicate and wrong-stage scores', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.score('a', 7); // cap is 6
    expect(s.last('a')).toEqual({ t: 'error', code: 'bad_score' });
    s.score('a', 2);
    s.score('a', 3);
    expect(s.last('a')).toEqual({ t: 'error', code: 'bad_score' });
    s.score('b', 1, 9000, false, 'tiebreak');
    expect(s.last('b')).toEqual({ t: 'error', code: 'bad_score' });
  });

  it('a missing score counts as 0 after durationMs + 5 s', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.score('a', 2);
    s.advance(3500 + 10000 + 4999);
    expect(s.of('a', 'result')).toHaveLength(0);
    s.advance(2);
    expect(s.of('a', 'result')[0]).toMatchObject({ winner: 0, scores: [2, 0] });
  });

  it('relays taps to the other player only, with ms clamped to the stage', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.send('a', { t: 'tap', x: 0.1, y: 0.2, ms: 99999 });
    expect(s.of('b', 'opponentTap')).toEqual([{ t: 'opponentTap', x: 0.1, y: 0.2, ms: 10000 }]);
    expect(s.of('a', 'opponentTap')).toHaveLength(0);
  });

  it('withholds taps in the clock game (they would reveal the stop time)', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'clock' });
    s.send('a', { t: 'tap', x: 0.5, y: 0.5, ms: 100 });
    expect(s.of('b', 'opponentTap')).toHaveLength(0);
  });

  it('rejects an unknown game id', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'nope' });
    expect(s.last('a')).toEqual({ t: 'error', code: 'bad_message' });
  });
});

describe('after the result', () => {
  function finished() {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.score('a', 3);
    s.score('b', 5);
    return s;
  }

  it('start is refused; only the host can go back to the lobby', () => {
    const s = finished();
    s.send('a', { t: 'start', gameId: 'ladder' });
    expect(s.last('a')).toEqual({ t: 'error', code: 'bad_message' });
    s.send('b', { t: 'lobby' });
    expect(s.last('b')).toEqual({ t: 'error', code: 'not_host' });
    s.send('a', { t: 'lobby' });
    s.send('a', { t: 'start', gameId: 'ladder' });
    expect(s.stage('a').gameId).toBe('ladder');
  });

  it('a rematch needs the host and the guest to both vote', () => {
    const s = finished();
    s.send('a', { t: 'rematch' });
    expect(s.of('a', 'stage')).toHaveLength(1);
    s.send('b', { t: 'rematch' });
    expect(s.of('a', 'stage')).toHaveLength(2);
    expect(s.stage('a')).toEqual(s.stage('b'));
    expect(s.stage('a').stage).toBe('main');
  });

  it('a rematch reshuffles the game and the seed', () => {
    const s = finished();
    const first = s.stage('a');
    s.send('a', { t: 'rematch' });
    s.send('b', { t: 'rematch' });
    const second = s.stage('a');
    expect(second.gameId).not.toBe(first.gameId);
    expect(second.seed).not.toBe(first.seed);
  });

  it('rematch before any result is bad_message', () => {
    const s = setup();
    s.send('a', { t: 'rematch' });
    expect(s.last('a')).toEqual({ t: 'error', code: 'bad_message' });
  });
});

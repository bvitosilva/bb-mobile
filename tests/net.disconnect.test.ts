import { describe, expect, it } from 'vitest';
import type { ClientMsg, ServerMsg } from '../src/net/protocol';
import { RECONNECT_MS, RoomManager } from '../src/net/rooms';
import { Rng } from '../src/core/rng';

function setup() {
  let t = 0;
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const sent: Record<string, ServerMsg[]> = { a: [], b: [] };
  const rm = new RoomManager({
    now: () => t,
    rng: new Rng(2),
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
  const code = (sent.a?.find((m) => m.t === 'created') as { code: string }).code;
  rm.handle('b', { t: 'join', code, name: 'Budi' });
  const send = (id: 'a' | 'b', m: ClientMsg) => rm.handle(id, m);
  const of = (id: 'a' | 'b', type: ServerMsg['t']) => (sent[id] ?? []).filter((m) => m.t === type);
  return { rm, send, of, advance, sent, now: () => t };
}

describe('disconnect and reconnect', () => {
  it('a drop mid-stage pauses and notifies the other player', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.rm.disconnect('b');
    expect(s.of('a', 'opponent')).toEqual([{ t: 'opponent', state: 'paused' }]);
    expect(s.rm.roomCount()).toBe(1);
  });

  it('returning inside the window restores the lane and restarts the stage for both', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.rm.disconnect('b');
    s.advance(RECONNECT_MS - 1000);
    s.rm.connect('b');
    expect(s.of('a', 'opponent').at(-1)).toEqual({ t: 'opponent', state: 'back' });
    const sa = s.of('a', 'stage');
    const sb = s.of('b', 'stage');
    expect(sa).toHaveLength(2);
    expect(sb.at(-1)).toEqual(sa.at(-1));
    s.advance(2000); // the old 60 s timer would fire inside this; it must be cancelled
    expect(s.of('a', 'room')).toHaveLength(1);
    // lane is restored: b can still report as lane 1
    s.send('a', { t: 'score', stage: 'main', score: 1, atMs: 100, capped: false });
    s.send('b', { t: 'score', stage: 'main', score: 4, atMs: 100, capped: false });
    expect(s.of('a', 'result')[0]).toMatchObject({ winner: 1, scores: [1, 4] });
  });

  it('a guest who does not return is removed and the host goes back to the lobby', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.rm.disconnect('b');
    s.advance(RECONNECT_MS + 1);
    expect(s.of('a', 'opponent').at(-1)).toEqual({ t: 'opponent', state: 'left' });
    expect(s.of('a', 'room').at(-1)).toEqual({ t: 'room', players: [{ name: 'Ani' }] });
    expect(s.rm.roomCount()).toBe(1);
    s.send('a', { t: 'start', gameId: 'balloon' }); // one player: refused
    expect(s.of('a', 'error').at(-1)).toEqual({ t: 'error', code: 'bad_message' });
  });

  it('a host who does not return sends everyone to the title screen', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.rm.disconnect('a');
    s.advance(RECONNECT_MS + 1);
    expect(s.of('b', 'closed')).toEqual([{ t: 'closed' }]);
    expect(s.rm.roomCount()).toBe(0);
  });

  it('both dropping deletes the room after the window', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.rm.disconnect('a');
    s.rm.disconnect('b');
    expect(s.rm.roomCount()).toBe(1);
    s.advance(RECONNECT_MS + 1);
    expect(s.rm.roomCount()).toBe(0);
  });

  it('a guest dropping in the lobby is removed at once', () => {
    const s = setup();
    s.rm.disconnect('b');
    expect(s.of('a', 'room').at(-1)).toEqual({ t: 'room', players: [{ name: 'Ani' }] });
  });

  it('the host dropping in the lobby closes the room for the guest at once', () => {
    const s = setup();
    s.rm.disconnect('a');
    expect(s.of('b', 'closed')).toEqual([{ t: 'closed' }]);
    expect(s.rm.roomCount()).toBe(0);
  });

  it('a return after the result resends the result', () => {
    const s = setup();
    s.send('a', { t: 'start', gameId: 'balloon' });
    s.send('a', { t: 'score', stage: 'main', score: 1, atMs: 1, capped: false });
    s.send('b', { t: 'score', stage: 'main', score: 2, atMs: 1, capped: false });
    s.rm.disconnect('b');
    s.rm.connect('b');
    expect(s.of('b', 'result')).toHaveLength(2);
  });
});

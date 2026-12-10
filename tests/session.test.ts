import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import type { TapInput } from '../src/core/types';
import type { ClientMsg, ServerMsg } from '../src/net/protocol';
import { RoomManager } from '../src/net/rooms';
import { OnlineSession } from '../src/net/session';

const STEP = 16;

function world() {
  let t = 0;
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const sessions: Record<string, OnlineSession> = {};
  const rm = new RoomManager({
    now: () => t,
    rng: new Rng(11),
    send: (id, m: ServerMsg) => sessions[id]?.handle(m),
    setTimer: (ms, fn) => {
      const e = { at: t + ms, fn, live: true };
      timers.push(e);
      return () => (e.live = false);
    },
  });
  const join = (id: string, name: string) => {
    const s = new OnlineSession({ name, send: (m: ClientMsg) => rm.handle(id, m), localTime: (x) => x });
    sessions[id] = s;
    rm.connect(id);
    return s;
  };
  /** Advance time one step; each session gets the taps its function returns. */
  const tick = (taps: Record<string, (ms: number) => TapInput[]>) => {
    t += STEP;
    for (const e of [...timers]) if (e.live && e.at <= t) ((e.live = false), e.fn());
    for (const [id, s] of Object.entries(sessions)) s.step(taps[id]?.(t) ?? [], t);
  };
  return { rm, join, tick, now: () => t, drop: (id: string) => rm.disconnect(id) };
}

const fast = (lane: 0 | 1) => (ms: number): TapInput[] => (Math.floor(ms / STEP) % 6 === 0 ? [{ lane, x: 0.5, y: 0.5 }] : []);

describe('OnlineSession over an in-memory server', () => {
  it('two phones play a balloon round and both see the server result', () => {
    const w = world();
    const a = w.join('a', 'Ani');
    const b = w.join('b', 'Budi');
    a.create();
    b.join(a.code!);
    expect(a.lane).toBe(0);
    expect(b.lane).toBe(1);
    expect(a.players).toEqual(['Ani', 'Budi']);
    a.start('balloon');
    for (let i = 0; i < 2000 && !(a.result && b.result); i++) w.tick({ a: fast(0) });
    expect(a.result).not.toBeNull();
    expect(a.result).toEqual(b.result);
    expect(a.result?.winner).toBe(0);
    expect(a.state).toBe('result');
  });

  it('forwards local taps so the opponent lane moves on the other phone', () => {
    const w = world();
    const a = w.join('a', 'Ani');
    const b = w.join('b', 'Budi');
    a.create();
    b.join(a.code!);
    a.start('balloon');
    for (let i = 0; i < 450; i++) w.tick({ a: fast(0) }); // a few seconds into play
    expect(b.match?.phase).toBe('play');
    expect(b.match?.scores[0]).toBeGreaterThan(0); // a's lane, played from relayed taps
  });

  it('freezes while the opponent is gone, and replays the round when they return', () => {
    const w = world();
    const a = w.join('a', 'Ani');
    const b = w.join('b', 'Budi');
    a.create();
    b.join(a.code!);
    a.start('balloon');
    for (let i = 0; i < 400; i++) w.tick({});
    w.drop('b');
    expect(a.paused).toBe(true);
    const before = a.match?.timeLeftMs;
    for (let i = 0; i < 100; i++) w.tick({});
    expect(a.match?.timeLeftMs).toBe(before);
    w.rm.connect('b');
    expect(a.paused).toBe(false);
    expect(a.match?.phase).toBe('intro'); // fresh flash card
  });

  it('goes to closed when the room is closed', () => {
    const w = world();
    const a = w.join('a', 'Ani');
    const b = w.join('b', 'Budi');
    a.create();
    b.join(a.code!);
    w.drop('a');
    expect(b.state).toBe('closed');
  });

  it('shows server errors', () => {
    const w = world();
    const a = w.join('a', 'Ani');
    a.join('ZZZZ');
    expect(a.error).toBe('no_room');
  });
});

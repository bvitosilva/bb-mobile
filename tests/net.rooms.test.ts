import { describe, expect, it } from 'vitest';
import { isValidCode, type ServerMsg } from '../src/net/protocol';
import { generateCode, IDLE_ROOM_MS, RoomManager } from '../src/net/rooms';
import { Rng } from '../src/core/rng';

function setup(seed = 1) {
  let t = 0;
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const sent: Record<string, ServerMsg[]> = {};
  const rm = new RoomManager({
    now: () => t,
    rng: new Rng(seed),
    send: (id, m) => (sent[id] ??= []).push(m),
    setTimer: (ms, fn) => {
      const e = { at: t + ms, fn, live: true };
      timers.push(e);
      return () => (e.live = false);
    },
  });
  const advance = (ms: number) => {
    t += ms;
    for (const e of timers) if (e.live && e.at <= t) ((e.live = false), e.fn());
  };
  const last = (id: string) => (sent[id] ?? []).at(-1);
  return { rm, advance, sent, last };
}

const create = (s: ReturnType<typeof setup>, id: string, name = 'Ani') => {
  s.rm.connect(id);
  s.rm.handle(id, { t: 'create', name });
  const m = s.last(id);
  if (m?.t !== 'created') throw new Error('no room');
  return m.code;
};

describe('generateCode', () => {
  it('makes 4 allowed letters', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 200; i++) expect(isValidCode(generateCode(rng))).toBe(true);
  });
});

describe('RoomManager rooms', () => {
  it('create gives lane 0 and a valid code', () => {
    const s = setup();
    s.rm.connect('a');
    s.rm.handle('a', { t: 'create', name: 'Ani' });
    const m = s.last('a');
    expect(m).toMatchObject({ t: 'created', lane: 0 });
    expect(isValidCode((m as { code: string }).code)).toBe(true);
  });

  it('join gives lane 1 and both players get the room with both names', () => {
    const s = setup();
    const code = create(s, 'a', 'Ani');
    s.rm.connect('b');
    s.rm.handle('b', { t: 'join', code, name: 'Budi' });
    expect(s.last('b')).toEqual({ t: 'room', players: [{ name: 'Ani' }, { name: 'Budi' }] });
    expect(s.sent.b).toContainEqual({ t: 'joined', code, lane: 1 });
    expect(s.last('a')).toEqual({ t: 'room', players: [{ name: 'Ani' }, { name: 'Budi' }] });
  });

  it('joining an unknown code gives no_room', () => {
    const s = setup();
    s.rm.connect('b');
    s.rm.handle('b', { t: 'join', code: 'ZZZZ', name: 'Budi' });
    expect(s.last('b')).toEqual({ t: 'error', code: 'no_room' });
  });

  it('a third player gets room_full', () => {
    const s = setup();
    const code = create(s, 'a');
    for (const id of ['b', 'c']) {
      s.rm.connect(id);
      s.rm.handle(id, { t: 'join', code, name: id });
    }
    expect(s.last('c')).toEqual({ t: 'error', code: 'room_full' });
  });

  it('joining your own room, or creating while in a room, is bad_message', () => {
    const s = setup();
    const code = create(s, 'a');
    s.rm.handle('a', { t: 'join', code, name: 'Ani' });
    expect(s.last('a')).toEqual({ t: 'error', code: 'bad_message' });
    s.rm.handle('a', { t: 'create', name: 'Ani' });
    expect(s.last('a')).toEqual({ t: 'error', code: 'bad_message' });
  });

  it('an empty room is deleted when its last player leaves', () => {
    const s = setup();
    create(s, 'a');
    expect(s.rm.roomCount()).toBe(1);
    s.rm.disconnect('a');
    expect(s.rm.roomCount()).toBe(0);
  });

  it('codes never collide while rooms exist', () => {
    const s = setup(5);
    const codes = new Set<string>();
    for (let i = 0; i < 300; i++) codes.add(create(s, `p${i}`));
    expect(codes.size).toBe(300);
  });

  it('a room idle for 10 minutes is deleted, and activity resets the clock', () => {
    const s = setup();
    const code = create(s, 'a');
    s.advance(IDLE_ROOM_MS - 1000);
    s.rm.handle('a', { t: 'ping', c: 1 });
    s.advance(IDLE_ROOM_MS - 1000);
    expect(s.rm.roomCount()).toBe(1);
    s.advance(2000);
    expect(s.rm.roomCount()).toBe(0);
    s.rm.connect('b');
    s.rm.handle('b', { t: 'join', code, name: 'Budi' });
    expect(s.last('b')).toEqual({ t: 'error', code: 'no_room' });
  });

  it('answers ping with pong carrying the server clock', () => {
    const s = setup();
    s.rm.connect('a');
    s.advance(500);
    s.rm.handle('a', { t: 'ping', c: 9 });
    expect(s.last('a')).toEqual({ t: 'pong', c: 9, s: 500 });
  });
});

describe('room cap', () => {
  it('refuses to create rooms beyond maxRooms with server_full', () => {
    const sent: ServerMsg[] = [];
    const rm = new RoomManager({ now: () => 0, rng: new Rng(1), send: (_id, m) => sent.push(m), setTimer: () => () => {}, maxRooms: 2 });
    for (const id of ['a', 'b', 'c']) {
      rm.connect(id);
      rm.handle(id, { t: 'create', name: id });
    }
    expect(rm.roomCount()).toBe(2);
    expect(sent.at(-1)).toEqual({ t: 'error', code: 'server_full' });
  });
});

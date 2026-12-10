import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { TokenBucket } from '../server/limits';
import { startServer } from '../server/index';
import type { ServerMsg } from '../src/net/protocol';

let close: (() => Promise<void>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
});

class Client {
  msgs: ServerMsg[] = [];
  closed = false;
  private constructor(readonly ws: WebSocket) {
    ws.on('message', (d) => this.msgs.push(JSON.parse(String(d)) as ServerMsg));
    ws.on('close', () => (this.closed = true));
  }
  static async open(port: number): Promise<Client> {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    await new Promise((r, e) => (ws.once('open', r), ws.once('error', e)));
    return new Client(ws);
  }
  send(o: unknown) {
    this.ws.send(JSON.stringify(o));
  }
  async until<T extends ServerMsg['t']>(t: T): Promise<Extract<ServerMsg, { t: T }>> {
    for (let i = 0; i < 200; i++) {
      const m = this.msgs.find((x) => x.t === t);
      if (m) return m as Extract<ServerMsg, { t: T }>;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`timeout waiting for ${t}; got ${JSON.stringify(this.msgs)}`);
  }
}

describe('TokenBucket', () => {
  it('allows a burst, then refuses, then refills over time', () => {
    let t = 0;
    const b = new TokenBucket(2, 10, () => t); // burst 2, 10 per second
    expect([b.take(), b.take(), b.take()]).toEqual([true, true, false]);
    t = 100; // one token back
    expect(b.take()).toBe(true);
    expect(b.take()).toBe(false);
  });
});

describe('relay server', () => {
  it('two real clients create, join, play a stage and get the same result', async () => {
    const srv = await startServer({ port: 0 });
    close = srv.close;
    const a = await Client.open(srv.port);
    const b = await Client.open(srv.port);
    a.send({ t: 'create', name: 'Ani' });
    const { code } = await a.until('created');
    b.send({ t: 'join', code, name: 'Budi' });
    await b.until('joined');
    a.send({ t: 'start', gameId: 'balloon' });
    const sa = await a.until('stage');
    expect(await b.until('stage')).toEqual(sa);
    a.send({ t: 'score', stage: 'main', score: 2, atMs: 9000, capped: false });
    b.send({ t: 'score', stage: 'main', score: 5, atMs: 9000, capped: false });
    const ra = await a.until('result');
    expect(ra).toEqual({ t: 'result', winner: 1, scores: [2, 5], tiebreak: false });
    expect(await b.until('result')).toEqual(ra);
    a.ws.close();
    b.ws.close();
  });

  it('answers garbage with bad_message and keeps the connection', async () => {
    const srv = await startServer({ port: 0 });
    close = srv.close;
    const a = await Client.open(srv.port);
    a.ws.send('not json');
    expect(await a.until('error')).toEqual({ t: 'error', code: 'bad_message' });
    expect(a.closed).toBe(false);
    a.ws.close();
  });

  it('a flooding client gets rate_limited and is then dropped', async () => {
    const srv = await startServer({ port: 0 });
    close = srv.close;
    const a = await Client.open(srv.port);
    for (let i = 0; i < 1000; i++) a.send({ t: 'ping', c: i });
    expect(await a.until('error')).toEqual({ t: 'error', code: 'rate_limited' });
    for (let i = 0; i < 200 && !a.closed; i++) await new Promise((r) => setTimeout(r, 10));
    expect(a.closed).toBe(true);
  });

  it('a dropped socket tells the opponent the game is paused', async () => {
    const srv = await startServer({ port: 0 });
    close = srv.close;
    const a = await Client.open(srv.port);
    const b = await Client.open(srv.port);
    a.send({ t: 'create', name: 'Ani' });
    const { code } = await a.until('created');
    b.send({ t: 'join', code, name: 'Budi' });
    await b.until('joined');
    a.send({ t: 'start', gameId: 'balloon' });
    await b.until('stage');
    b.ws.terminate();
    expect(await a.until('opponent')).toEqual({ t: 'opponent', state: 'paused' });
    a.ws.close();
  });
});

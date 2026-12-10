import { describe, expect, it } from 'vitest';
import { ClockSync, NetClient, type SocketLike } from '../src/net/client';
import type { ClientMsg, ServerMsg } from '../src/net/protocol';

describe('ClockSync', () => {
  it('has offset 0 before any sample', () => {
    expect(new ClockSync().toLocal(500)).toBe(500);
  });

  it('estimates the offset from the lowest-latency sample', () => {
    const c = new ClockSync();
    // server clock runs 1000 ahead. A slow sample (rtt 200, lopsided) and a fast one (rtt 20)
    c.add(0, 1190, 200);
    c.add(1000, 2010, 1020);
    expect(c.offset).toBe(1000);
    expect(c.toLocal(5000)).toBe(4000);
    expect(c.toServer(4000)).toBe(5000);
  });
});

class FakeSocket implements SocketLike {
  sent: string[] = [];
  closed = false;
  onopen: (() => void) | null = null;
  onmessage: ((data: string) => void) | null = null;
  onclose: (() => void) | null = null;
  send(d: string) {
    this.sent.push(d);
  }
  close() {
    this.closed = true;
    this.onclose?.();
  }
}

function make() {
  let t = 0;
  const sock = new FakeSocket();
  const got: ServerMsg[] = [];
  const status: string[] = [];
  const client = new NetClient({ url: 'ws://x', now: () => t, createSocket: () => sock, onMessage: (m) => got.push(m), onStatus: (s) => status.push(s) });
  return { sock, got, status, client, setNow: (n: number) => (t = n) };
}

describe('NetClient', () => {
  it('reports open and closed', () => {
    const { sock, status, client } = make();
    client.connect();
    sock.onopen?.();
    sock.close();
    expect(status).toEqual(['open', 'closed']);
  });

  it('sends typed messages as JSON', () => {
    const { sock, client } = make();
    client.connect();
    const m: ClientMsg = { t: 'create', name: 'Ani' };
    client.send(m);
    expect(JSON.parse(sock.sent[0]!)).toEqual(m);
  });

  it('delivers server messages and ignores garbage', () => {
    const { sock, got, client } = make();
    client.connect();
    sock.onmessage?.('{"t":"closed"}');
    sock.onmessage?.('nope');
    expect(got).toEqual([{ t: 'closed' }]);
  });

  it('pings, learns the offset from pongs, and maps server start times to local time', () => {
    const { sock, got, client, setNow } = make();
    client.connect();
    sock.onopen?.();
    setNow(100);
    client.ping();
    const ping = JSON.parse(sock.sent.at(-1)!) as { t: string; c: number };
    expect(ping).toEqual({ t: 'ping', c: 100 });
    setNow(120); // rtt 20, server read 1110 at the midpoint
    sock.onmessage?.(JSON.stringify({ t: 'pong', c: 100, s: 1110 }));
    expect(client.localTime(5000)).toBe(4000);
    expect(got).toEqual([]); // pongs are consumed, not forwarded
  });
});

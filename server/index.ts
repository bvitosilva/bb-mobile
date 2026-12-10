import { randomUUID } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import { Rng } from '../src/core/rng';
import { MAX_MESSAGE_BYTES, parseClientMessage, type ServerMsg } from '../src/net/protocol';
import { RoomManager } from '../src/net/rooms';
import { TokenBucket } from './limits';

const BURST = 120;
const PER_SECOND = 60;
/** After this many refused messages the connection is dropped. */
const MAX_VIOLATIONS = 5;
const MAX_ROOMS = 200;

/** Thin adapter: sockets in, parsed messages to RoomManager, its output back to sockets. */
export function startServer(opts: { port: number }): Promise<{ port: number; close(): Promise<void> }> {
  const sockets = new Map<string, WebSocket>();
  const rooms = new RoomManager({
    now: Date.now,
    rng: new Rng((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0),
    send: (id, msg: ServerMsg) => {
      const ws = sockets.get(id);
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    },
    setTimer: (ms, fn) => {
      const h = setTimeout(fn, ms);
      return () => clearTimeout(h);
    },
    maxRooms: MAX_ROOMS,
  });

  const wss = new WebSocketServer({ port: opts.port, maxPayload: MAX_MESSAGE_BYTES });
  wss.on('connection', (ws) => {
    const id = randomUUID();
    sockets.set(id, ws);
    rooms.connect(id);
    const bucket = new TokenBucket(BURST, PER_SECOND);
    let violations = 0;
    const reply = (msg: ServerMsg) => ws.send(JSON.stringify(msg));

    ws.on('message', (data) => {
      if (!bucket.take()) {
        if (++violations >= MAX_VIOLATIONS) return ws.close(1008, 'rate limited');
        return reply({ t: 'error', code: 'rate_limited' });
      }
      const msg = parseClientMessage(String(data));
      if (!msg) return reply({ t: 'error', code: 'bad_message' });
      rooms.handle(id, msg);
    });
    ws.on('close', () => {
      sockets.delete(id);
      rooms.disconnect(id);
    });
    ws.on('error', () => ws.terminate());
  });

  return new Promise((resolve, reject) => {
    wss.once('error', reject);
    wss.once('listening', () => {
      const addr = wss.address();
      resolve({
        port: typeof addr === 'object' && addr ? addr.port : opts.port,
        close: () =>
          new Promise<void>((done) => {
            for (const c of wss.clients) c.terminate();
            wss.close(() => done());
          }),
      });
    });
  });
}

// Run directly: `npm run server`
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 8787);
  void startServer({ port }).then((s) => console.log(`mainan-gabut relay on :${s.port}`));
}

import { parseServerMessage, type ClientMsg, type ServerMsg } from './protocol';

/** The few WebSocket members we use, so tests can fake it. */
export interface SocketLike {
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((data: string) => void) | null;
  onclose: (() => void) | null;
}

/** Keeps the best (lowest round trip) estimate of server clock minus local clock. */
export class ClockSync {
  offset = 0;
  private bestRtt = Infinity;

  /** sentAt and recvAt are local times; serverAt is the server's clock when it answered. */
  add(sentAt: number, serverAt: number, recvAt: number): void {
    const rtt = recvAt - sentAt;
    if (rtt >= this.bestRtt) return;
    this.bestRtt = rtt;
    this.offset = serverAt - (sentAt + recvAt) / 2;
  }

  toLocal(serverTime: number): number {
    return serverTime - this.offset;
  }

  toServer(localTime: number): number {
    return localTime + this.offset;
  }
}

export interface NetClientOptions {
  url: string;
  now(): number;
  createSocket(url: string): SocketLike;
  onMessage(msg: ServerMsg): void;
  onStatus(status: 'open' | 'closed'): void;
}

export class NetClient {
  private socket: SocketLike | null = null;
  private readonly sync = new ClockSync();

  constructor(private readonly opts: NetClientOptions) {}

  connect(): void {
    const s = this.opts.createSocket(this.opts.url);
    this.socket = s;
    s.onopen = () => this.opts.onStatus('open');
    s.onclose = () => this.opts.onStatus('closed');
    s.onmessage = (data) => {
      const msg = parseServerMessage(data);
      if (!msg) return;
      if (msg.t === 'pong') this.sync.add(msg.c, msg.s, this.opts.now());
      else this.opts.onMessage(msg);
    };
  }

  send(msg: ClientMsg): void {
    this.socket?.send(JSON.stringify(msg));
  }

  /** One clock-sync probe; call a few times after connecting. */
  ping(): void {
    this.send({ t: 'ping', c: this.opts.now() });
  }

  close(): void {
    this.socket?.close();
  }

  /** Server time (e.g. a stage's startAt) as a time on this phone's clock. */
  localTime(serverTime: number): number {
    return this.sync.toLocal(serverTime);
  }
}

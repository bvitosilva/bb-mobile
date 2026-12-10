import { GAMES } from '../core/games';
import type { I18n, TextKey } from '../core/i18n';
import { NetClient, type SocketLike } from '../net/client';
import { OnlineSession } from '../net/session';

/** Where the relay runs. Override at build time with VITE_SERVER_URL. */
export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? `ws://${location.hostname}:8787`;
const PROBES = 5;

function browserSocket(url: string): SocketLike {
  const ws = new WebSocket(url);
  const s: SocketLike = {
    send: (d) => ws.send(d),
    close: () => ws.close(),
    onopen: null,
    onmessage: null,
    onclose: null,
  };
  ws.onopen = () => s.onopen?.();
  ws.onmessage = (e) => s.onmessage?.(String(e.data));
  ws.onclose = () => s.onclose?.();
  ws.onerror = () => ws.close();
  return s;
}

export interface Online {
  session: OnlineSession;
  client: NetClient;
}

/** Open a connection, sync the clock with a few pings, then call onReady. */
export function connectOnline(opts: { name: string; onChange(): void; onDown(): void; onReady(o: Online): void }): Online {
  const state: { o?: Online } = {};
  const client = new NetClient({
    url: SERVER_URL,
    now: () => performance.now(),
    createSocket: browserSocket,
    onMessage: (m) => {
      state.o?.session.handle(m);
      opts.onChange();
    },
    onStatus: (s) => {
      if (s === 'closed') return opts.onDown();
      for (let i = 0; i < PROBES; i++) setTimeout(() => client.ping(), i * 150);
      setTimeout(() => state.o && opts.onReady(state.o), PROBES * 150);
    },
  });
  const session = new OnlineSession({ name: opts.name, send: (m) => client.send(m), localTime: (t) => client.localTime(t) });
  state.o = { session, client };
  client.connect();
  return state.o;
}

type Make = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, onClick?: () => void) => HTMLElementTagNameMap[K];

const ERROR_KEY: Record<string, TextKey> = { no_room: 'online.err.no_room', room_full: 'online.err.room_full' };
export const errorText = (i18n: I18n, code: string): string => i18n.t(ERROR_KEY[code] ?? 'online.err.other');

/** "Lawan Teman": create a room or type a friend's code. Placeholder look. */
export function friendPanel(root: HTMLElement, i18n: I18n, h: Make, a: { onCreate(): void; onJoin(code: string): void; onBack(): void; status: string }): void {
  const input = h('input');
  input.id = 'code-input';
  input.maxLength = 4;
  input.placeholder = i18n.t('online.enter');
  input.autocapitalize = 'characters';
  input.oninput = () => (input.value = input.value.toUpperCase());
  const row = h('div');
  row.className = 'row';
  row.append(input, h('button', i18n.t('online.join'), () => a.onJoin(input.value)));
  const status = h('p', a.status);
  status.id = 'online-status';
  root.replaceChildren(h('button', i18n.t('online.create'), a.onCreate), row, status, h('button', i18n.t('online.back'), a.onBack));
}

/** The room: code, who is here, and (host only) the game buttons. */
export function lobbyPanel(root: HTMLElement, i18n: I18n, h: Make, s: OnlineSession, a: { onPick(gameId: string): void; onLeave(): void }): void {
  const code = h('h2', `${i18n.t('online.code')}: ${s.code ?? ''}`);
  code.id = 'room-code';
  const names = h('p', s.players.join('  vs  '));
  names.id = 'room-players';
  const nodes: HTMLElement[] = [code, names];
  if (s.players.length < 2) nodes.push(h('p', i18n.t('online.waiting')));
  else if (s.lane === 0) {
    nodes.push(h('p', i18n.t('online.hostpick')));
    const row = h('div');
    row.className = 'row';
    for (const g of GAMES) {
      const b = h('button', i18n.t(g.titleKey), () => a.onPick(g.id));
      b.dataset.game = g.id;
      row.append(b);
    }
    nodes.push(row);
  } else nodes.push(h('p', i18n.t('online.waithost')));
  nodes.push(h('button', i18n.t('online.back'), a.onLeave));
  root.replaceChildren(...nodes);
}

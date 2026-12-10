import { GAMES } from '../core/games';
import { createI18n, type TextKey } from '../core/i18n';
import { Match, STEP_MS } from '../core/match';
import { defaultPlayerName } from '../core/names';
import { Rng } from '../core/rng';
import { FixedStepper } from '../core/stepper';
import type { Difficulty, MiniGameDef, TapInput } from '../core/types';
import { toLaneTap } from './input';
import { REVEAL_MS } from './reveal';
import { SCREEN_ART, UI_ART } from './art';
import { H, render, renderReveal, W } from './render';
import { connectOnline, errorText, friendPanel, lobbyPanel, type Online } from './online-ui';

const i18n = createI18n();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('c');
const ctx = canvas.getContext('2d')!;
const menu = $('menu');
const resultEl = $('result');
const titleEl = $('title');
const modeEl = $('mode');
const homeEl = $('home');
const friendEl = $('friend');
const lobbyEl = $('lobby');
const playerName = defaultPlayerName(new Rng((Math.random() * 2 ** 32) >>> 0));
const names = () => ({ you: playerName, opponent: i18n.t('cpu.name') });

let difficulty: Difficulty = 'normal';
const DIFFICULTY_KEY = { easy: 'difficulty.easy', normal: 'difficulty.normal', hard: 'difficulty.hard' } as const satisfies Record<Difficulty, TextKey>;
/** Exactly one full-screen panel is visible at a time (none while a game is being played). */
type Screen = 'title' | 'home' | 'mode' | 'menu' | 'friend' | 'lobby' | 'result' | 'play';
const panels: Record<Exclude<Screen, 'play'>, HTMLElement> = { title: titleEl, home: homeEl, mode: modeEl, menu, friend: friendEl, lobby: lobbyEl, result: resultEl };
function show(screen: Screen) {
  for (const [name, panel] of Object.entries(panels)) panel.hidden = name !== screen;
  if (screen !== 'play') current = null;
}

let current: { def: MiniGameDef; match: Match } | null = null;
let pending: TapInput[] = [];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', onClick?: () => void) {
  const e = document.createElement(tag);
  e.textContent = text;
  if (onClick) e.onclick = onClick;
  return e;
}

function pic(src: string, className = '') {
  const i = document.createElement('img');
  i.src = src;
  i.alt = '';
  i.draggable = false;
  i.className = className;
  return i;
}
function place<T extends HTMLElement>(e: T, css: Partial<CSSStyleDeclaration>) {
  e.classList.add('abs');
  Object.assign(e.style, css);
  return e;
}

function showTitle() {
  show('title');
  $('start').setAttribute('aria-label', i18n.t('menu.play'));
  $('rotate').textContent = i18n.t('rotate.hint');
}

function showHome() {
  show('home');
  const choice = (left: string, icon: string, plate: string, label: TextKey, onClick: () => void) => {
    const c = document.createElement('div');
    c.className = 'choice';
    c.style.left = left;
    c.style.top = '24%';
    const btn = el('button', '', onClick);
    btn.className = 'obj plate-wrap';
    btn.setAttribute('aria-label', i18n.t(label));
    btn.append(pic(plate), el('span', i18n.t(label)));
    c.append(pic(icon, 'icon'), btn);
    return c;
  };
  homeEl.replaceChildren(
    pic(SCREEN_ART.home, 'bg'),
    choice('14%', UI_ART.iconSolo, UI_ART.btnSolo, 'home.solo', showMode),
    choice('54%', UI_ART.iconDuo, UI_ART.btnFriend, 'home.friend', () => showFriend()),
  );
}

// ---- online (Lawan Teman) ----
let online: Online | null = null;
let onlineResultShown = false;

function leaveOnline() {
  online?.client.close();
  online = null;
}

function showFriend(status = '') {
  leaveOnline();
  friendPanel(friendEl, i18n, el, { status, onBack: showHome, onCreate: () => startOnline(null), onJoin: (code) => startOnline(code) });
  show('friend');
}

function startOnline(code: string | null) {
  friendPanel(friendEl, i18n, el, { status: i18n.t('online.connecting'), onBack: showHome, onCreate: () => {}, onJoin: () => {} });
  online = connectOnline({
    name: playerName,
    onChange: refreshOnline,
    onDown: () => {
      const wasPlaying = online !== null;
      online = null;
      if (wasPlaying) showFriend(i18n.t('online.failed'));
    },
    onReady: ({ session }) => (code ? session.join(code) : session.create()),
  });
}

/** Called after every server message: pick the panel that matches the session. */
function refreshOnline() {
  const s = online?.session;
  if (!s) return;
  if (s.error && s.state === 'idle') return showFriend(errorText(i18n, s.error));
  if (s.state === 'closed') return showFriend();
  if (s.state === 'lobby') {
    onlineResultShown = false;
    lobbyPanel(lobbyEl, i18n, el, s, { onPick: (id) => s.start(id), onLeave: () => showFriend() });
    return show('lobby');
  }
  if (s.state === 'playing') {
    onlineResultShown = false;
    pending = [];
    show('play');
  }
}

function showOnlineResult(online: Online) {
  const s = online.session;
  const r = s.result!;
  const title = r.winner === 'draw' ? 'result.draw' : r.winner === s.lane ? 'result.win' : 'result.lose';
  const [mine, theirs] = [r.scores[s.lane], r.scores[1 - s.lane as 0 | 1]];
  resultEl.replaceChildren(
    el('h2', i18n.t(title)),
    el('p', `${s.players[s.lane] ?? ''} ${i18n.t('result.score', { n: mine })} · ${s.players[1 - s.lane] ?? ''} ${i18n.t('result.score', { n: theirs })}`),
    ...(r.tiebreak ? [el('p', i18n.t('result.tiebreak'))] : []),
  );
  const row = el('div');
  row.className = 'row';
  row.append(el('button', i18n.t('result.again'), () => s.rematch()));
  if (s.lane === 0) row.append(el('button', i18n.t('online.lobby'), () => s.toLobby()));
  resultEl.append(row, el('p', i18n.t('online.waitvote')));
  (resultEl.lastElementChild as HTMLElement).hidden = true;
  row.firstElementChild?.addEventListener('click', () => ((resultEl.lastElementChild as HTMLElement).hidden = false));
  show('result');
}

function showMode() {
  show('mode');
  $('toast').hidden = true;
  $('mode-free').setAttribute('aria-label', i18n.t('mode.free'));
  $('mode-adv').setAttribute('aria-label', `${i18n.t('mode.adventure')} (${i18n.t('mode.soon')})`);
}

let toastTimer: number | undefined;
function showSoon() {
  const t = $('toast');
  t.textContent = i18n.t('mode.soon');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 1500);
}

/** Where the four pedestals are on the game picker backdrop (percent of the frame). */
const PEDESTAL_X = [19, 39.7, 60.3, 80.9];

function showMenu() {
  show('menu');
  const label = (text: string, css: Partial<CSSStyleDeclaration>) => {
    const l = el('div', text);
    l.className = 'label';
    return place(l, css);
  };
  const nodes: HTMLElement[] = [pic(SCREEN_ART.picker, 'bg'), label(i18n.t('menu.pick'), { left: '50%', top: '4.5%', transform: 'translateX(-50%)', fontSize: '3.4cqw' })];
  GAMES.forEach((def, i) => {
    const x = `${PEDESTAL_X[i]}%`;
    const tile = el('button', '', () => start(def));
    tile.className = 'obj';
    tile.setAttribute('aria-label', i18n.t(def.titleKey));
    tile.append(pic(UI_ART.tile[def.id as keyof typeof UI_ART.tile]));
    nodes.push(place(tile, { left: x, top: '44%', width: '17.5cqw', transform: 'translate(-50%, -64%)' }));
    nodes.push(label(i18n.t(def.titleKey), { left: x, top: '63%', transform: 'translateX(-50%)', fontSize: '1.9cqw' }));
  });
  // difficulty: three badges, the chosen one gets the ring
  (['easy', 'normal', 'hard'] as const).forEach((d, i) => {
    const x = 33 + i * 12;
    const b = el('button', '', () => {
      difficulty = d;
      showMenu();
    });
    b.className = 'obj';
    b.setAttribute('aria-label', i18n.t(DIFFICULTY_KEY[d]));
    b.append(pic(UI_ART.badge[d]));
    nodes.push(place(b, { left: `${x}%`, top: '80%', width: '7.5cqw', transform: 'translateX(-50%)' }));
    nodes.push(label(i18n.t(DIFFICULTY_KEY[d]), { left: `${x}%`, top: '92%', transform: 'translateX(-50%)', fontSize: '1.6cqw' }));
    if (d === difficulty) nodes.push(place(pic(UI_ART.badge.selected), { left: `${x}%`, top: '79%', width: '9.5cqw', transform: 'translateX(-50%)', pointerEvents: 'none' }));
  });
  const lang = el('div');
  lang.className = 'row';
  for (const l of ['id', 'en'] as const) {
    const b = el('button', l.toUpperCase(), () => {
      i18n.setLang(l);
      document.documentElement.lang = l;
      showMenu();
    });
    if (l === i18n.lang) b.className = 'on';
    lang.append(b);
  }
  nodes.push(place(lang, { right: '3%', bottom: '4%' }));
  menu.replaceChildren(...nodes);
  $('rotate').textContent = i18n.t('rotate.hint');
}

function start(def: MiniGameDef) {
  show('play');
  pending = [];
  current = { def, match: new Match(def, { seed: (Date.now() & 0x7fffffff) >>> 0, difficulty }) };
}

function showResult(def: MiniGameDef, m: Match) {
  const r = m.result!;
  const title = r.winner === 'draw' ? 'result.draw' : r.winner === 0 ? 'result.win' : 'result.lose';
  resultEl.replaceChildren(
    el('h2', i18n.t(title)),
    el('p', `${names().you} ${i18n.t('result.score', { n: r.scores[0] })} · ${names().opponent} ${i18n.t('result.score', { n: r.scores[1] })}`),
    ...(r.tiebreak ? [el('p', i18n.t('result.tiebreak'))] : []),
  );
  const row = el('div');
  row.className = 'row';
  row.append(el('button', i18n.t('result.again'), () => start(def)), el('button', i18n.t('result.menu'), showMenu));
  resultEl.append(row);
  show('result');
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pending.push(toLaneTap(e.clientX, e.clientY, canvas.getBoundingClientRect()));
});

const stepper = new FixedStepper(STEP_MS);
let last = performance.now();
let revealStart: number | null = null;
function frame(now: number) {
  const steps = stepper.advance(now - last);
  last = now;
  const sess = online?.session;
  if (sess?.match && (sess.state === 'playing' || (sess.state === 'result' && !onlineResultShown))) {
    const match = sess.match;
    for (let i = 0; i < steps; i++) {
      sess.step(pending, now);
      pending = [];
    }
    const nm = { you: sess.players[0] ?? playerName, opponent: sess.players[1] ?? '' }; // names in lane order (left, right)
    if (match.result) {
      revealStart ??= now;
      renderReveal(ctx, match.result.scores, match.result.winner, now - revealStart, nm);
      if (now - revealStart >= REVEAL_MS + 400 && sess.state === 'result') {
        onlineResultShown = true;
        showOnlineResult(online!);
      }
    } else {
      revealStart = null;
      render(ctx, match, i18n, nm);
      if (sess.paused) {
        ctx.fillStyle = '#222';
        ctx.font = 'bold 40px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(i18n.t('online.paused'), W / 2, H / 2);
      }
    }
  } else if (current) {
    const { def, match } = current;
    for (let i = 0; i < steps; i++) {
      match.step(pending);
      pending = [];
    }
    if (match.result) {
      revealStart ??= now;
      renderReveal(ctx, match.result.scores, match.result.winner, now - revealStart, names());
      if (now - revealStart >= REVEAL_MS + 400) showResult(def, match); // hold the final numbers briefly
    } else {
      revealStart = null;
      render(ctx, match, i18n, names());
    }
  } else {
    revealStart = null;
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}

$('start').onclick = showHome;
$('mode-free').onclick = showMenu;
$('mode-adv').onclick = showSoon;
showTitle();
requestAnimationFrame(frame);

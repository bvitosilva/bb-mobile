import { GAMES } from '../core/games';
import { createI18n, type TextKey } from '../core/i18n';
import { Match, STEP_MS } from '../core/match';
import { defaultPlayerName } from '../core/names';
import { Rng } from '../core/rng';
import { FixedStepper } from '../core/stepper';
import type { Difficulty, MiniGameDef, TapInput } from '../core/types';
import { toLaneTap } from './input';
import { REVEAL_MS } from './reveal';
import { H, render, renderReveal, W } from './render';

const i18n = createI18n();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('c');
const ctx = canvas.getContext('2d')!;
const menu = $('menu');
const resultEl = $('result');
const titleEl = $('title');
const modeEl = $('mode');
const homeEl = $('home');
const playerName = defaultPlayerName(new Rng((Math.random() * 2 ** 32) >>> 0));
const names = () => ({ you: playerName, opponent: i18n.t('cpu.name') });

let difficulty: Difficulty = 'normal';
const DIFFICULTY_KEY = { easy: 'difficulty.easy', normal: 'difficulty.normal', hard: 'difficulty.hard' } as const satisfies Record<Difficulty, TextKey>;
/** Exactly one full-screen panel is visible at a time (none while a game is being played). */
type Screen = 'title' | 'home' | 'mode' | 'menu' | 'result' | 'play';
const panels: Record<Exclude<Screen, 'play'>, HTMLElement> = { title: titleEl, home: homeEl, mode: modeEl, menu, result: resultEl };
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

function showTitle() {
  show('title');
  $('start').setAttribute('aria-label', i18n.t('menu.play'));
  $('rotate').textContent = i18n.t('rotate.hint');
}

function showHome() {
  show('home');
  $('home-solo').textContent = i18n.t('home.solo');
  $('home-friend').textContent = i18n.t('home.friend');
  $('home-toast').hidden = true;
}

let homeToastTimer: number | undefined;
function friendSoon() {
  const t = $('home-toast');
  t.textContent = i18n.t('mode.soon');
  t.hidden = false;
  clearTimeout(homeToastTimer);
  homeToastTimer = window.setTimeout(() => (t.hidden = true), 1500);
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

function showMenu() {
  show('menu');
  menu.replaceChildren(el('h1', i18n.t('menu.title')), el('p', i18n.t('menu.pick')));
  const games = el('div');
  games.className = 'row';
  for (const def of GAMES) games.append(el('button', i18n.t(def.titleKey), () => start(def)));
  const diff = el('div');
  diff.className = 'row';
  for (const d of ['easy', 'normal', 'hard'] as const) {
    const b = el('button', i18n.t(DIFFICULTY_KEY[d]), () => {
      difficulty = d;
      showMenu();
    });
    if (d === difficulty) b.className = 'on';
    diff.append(b);
  }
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
  menu.append(games, el('p', i18n.t('menu.difficulty')), diff, el('p', i18n.t('menu.language')), lang);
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
  if (current) {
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
$('home-solo').onclick = showMode;
$('home-friend').onclick = friendSoon;
$('mode-free').onclick = showMenu;
$('mode-adv').onclick = showSoon;
showTitle();
requestAnimationFrame(frame);

import { GAMES } from '../core/games';
import { createI18n, type TextKey } from '../core/i18n';
import { Match } from '../core/match';
import { STEP_MS } from '../core/match';
import { FixedStepper } from '../core/stepper';
import type { Difficulty, MiniGameDef, TapInput } from '../core/types';
import { toLaneTap } from './input';
import { H, render, W } from './render';

const i18n = createI18n();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('c');
const ctx = canvas.getContext('2d')!;
const menu = $('menu');
const resultEl = $('result');

let difficulty: Difficulty = 'normal';
let current: { def: MiniGameDef; match: Match } | null = null;
let pending: TapInput[] = [];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', onClick?: () => void) {
  const e = document.createElement(tag);
  e.textContent = text;
  if (onClick) e.onclick = onClick;
  return e;
}

function showMenu() {
  current = null;
  resultEl.hidden = true;
  menu.hidden = false;
  menu.replaceChildren(el('h1', i18n.t('menu.title')), el('p', i18n.t('menu.pick')));
  const games = el('div');
  games.className = 'row';
  for (const def of GAMES) games.append(el('button', i18n.t(def.titleKey), () => start(def)));
  const diff = el('div');
  diff.className = 'row';
  for (const d of ['easy', 'normal', 'hard'] as const) {
    const b = el('button', i18n.t(`difficulty.${d}` as TextKey), () => {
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
  menu.hidden = true;
  resultEl.hidden = true;
  pending = [];
  current = { def, match: new Match(def, { seed: (Date.now() & 0x7fffffff) >>> 0, difficulty }) };
}

function showResult(def: MiniGameDef, m: Match) {
  const r = m.result!;
  const title = r.winner === 'draw' ? 'result.draw' : r.winner === 0 ? 'result.win' : 'result.lose';
  resultEl.replaceChildren(
    el('h2', i18n.t(title)),
    el('p', `${i18n.t('hud.you')} ${i18n.t('result.score', { n: r.scores[0] })} · ${i18n.t('hud.cpu')} ${i18n.t('result.score', { n: r.scores[1] })}`),
    ...(r.tiebreak ? [el('p', i18n.t('result.tiebreak'))] : []),
  );
  const row = el('div');
  row.className = 'row';
  row.append(el('button', i18n.t('result.again'), () => start(def)), el('button', i18n.t('result.menu'), showMenu));
  resultEl.append(row);
  resultEl.hidden = false;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pending.push(toLaneTap(e.clientX, e.clientY, canvas.getBoundingClientRect()));
});

const stepper = new FixedStepper(STEP_MS);
let last = performance.now();
let shownResult = false;
function frame(now: number) {
  const steps = stepper.advance(now - last);
  last = now;
  if (current) {
    const { def, match } = current;
    for (let i = 0; i < steps; i++) {
      match.step(pending);
      pending = [];
    }
    render(ctx, match, i18n);
    if (match.phase === 'result' && !shownResult) {
      shownResult = true;
      showResult(def, match);
    } else if (match.phase !== 'result') shownResult = false;
  } else {
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}

showMenu();
requestAnimationFrame(frame);

import type { I18n } from '../core/i18n';
import { mash } from '../core/games/mash';
import type { Match } from '../core/match';
import { ART } from './art';
import type { GameView } from '../core/types';

/** Placeholder look: flat colours and plain shapes only. Final art is vito's call. */
export const W = 1280;
export const H = 720;
const LANE_W = W / 2;
const PALETTE = ['#e57373', '#64b5f6', '#81c784', '#ffd54f', '#ba68c8'];

type Ctx = CanvasRenderingContext2D;

const images = new Map<string, HTMLImageElement>();
function image(src: string): HTMLImageElement {
  let img = images.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    images.set(src, img);
  }
  return img;
}
const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;
/** Start loading all art up front so the first intro isn't blank. */
for (const a of Object.values(ART)) {
  image(a.intro);
  image(a.backdrop);
}

function text(c: Ctx, s: string, x: number, y: number, size: number, color = '#222', align: CanvasTextAlign = 'center') {
  c.fillStyle = color;
  c.font = `bold ${size}px system-ui, sans-serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(s, x, y);
}

function drawLane(c: Ctx, v: GameView, lane: 0 | 1, ox: number) {
  const cx = ox + LANE_W / 2;
  switch (v.kind) {
    case 'balloon': {
      const l = v.lanes[lane];
      const r = 40 + l.inflate * 120;
      c.fillStyle = PALETTE[0]!;
      c.beginPath();
      c.arc(cx, 380, r, 0, Math.PI * 2);
      c.fill();
      text(c, `${l.pops}`, cx, 600, 56);
      break;
    }
    case 'ladder': {
      const l = v.lanes[lane];
      c.fillStyle = '#bbb';
      c.fillRect(cx - 90, 100, 12, 520);
      c.fillRect(cx + 78, 100, 12, 520);
      for (let i = 0; i < 8; i++) c.fillRect(cx - 90, 120 + i * 65, 180, 8);
      const y = 580 - ((l.rungs % 8) / 8) * 460;
      c.fillStyle = PALETTE[1]!;
      c.fillRect(cx - 24, y - 24, 48, 48);
      text(c, `${l.rungs}`, cx, 660, 40);
      break;
    }
    case 'clock': {
      const l = v.lanes[lane];
      c.strokeStyle = '#555';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(cx, 360, 170, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = PALETTE[2]!;
      c.fillRect(cx - 6, 180, 12, 30); // target mark at 12
      const a = ((l.angle - 90) * Math.PI) / 180;
      c.strokeStyle = l.locked ? PALETTE[3]! : PALETTE[0]!;
      c.beginPath();
      c.moveTo(cx, 360);
      c.lineTo(cx + Math.cos(a) * 150, 360 + Math.sin(a) * 150);
      c.stroke();
      text(c, l.lastScore === null ? `${v.round + 1}/${v.rounds}` : `+${l.lastScore}`, cx, 600, 48);
      break;
    }
    case 'odd': {
      const l = v.lanes[lane];
      const cw = (LANE_W - 80) / l.cols;
      const ch = (H - 260) / l.rows;
      l.cells.forEach((col, i) => {
        c.globalAlpha = l.lockedOut ? 0.35 : 1;
        c.fillStyle = PALETTE[col % PALETTE.length]!;
        c.fillRect(ox + 40 + (i % l.cols) * cw + 6, 110 + Math.floor(i / l.cols) * ch + 6, cw - 12, ch - 12);
      });
      c.globalAlpha = 1;
      text(c, `${l.score}`, cx, 660, 40);
      break;
    }
    case 'mash': {
      const l = v.lanes[lane];
      c.fillStyle = PALETTE[3]!;
      c.beginPath();
      c.arc(cx, 380, 110, 0, Math.PI * 2);
      c.fill();
      text(c, `${l.taps}`, cx, 380, 72);
      break;
    }
  }
}

export function render(c: Ctx, m: Match, i18n: I18n): void {
  c.fillStyle = '#f2f2f2';
  c.fillRect(0, 0, W, H);

  if (m.phase === 'intro' || m.phase === 'tiebreak-intro') {
    const def = m.phase === 'intro' ? m.def : mash;
    const left = Math.ceil(m.introLeftMs / 1000);
    const art = ART[def.id];
    const img = art && image(art.intro);
    if (img && ready(img)) {
      c.drawImage(img, 0, 0, W, H);
      text(c, `${left}`, W - 50, H - 50, 56, '#555'); // placeholder countdown, look is vito's call
      return;
    }
    text(c, i18n.t(def.titleKey), W / 2, 200, 72);
    text(c, i18n.t(def.verbKey), W / 2, 340, 110, '#c0392b');
    text(c, i18n.t(def.hintKey), W / 2, 470, 36, '#555');
    text(c, `${left}`, W / 2, 600, 80);
    return;
  }

  const v = m.view();
  const bg = ART[m.phase === 'tiebreak' ? 'mash' : m.def.id]?.backdrop;
  const bgImg = bg ? image(bg) : undefined;
  if (bgImg && ready(bgImg)) c.drawImage(bgImg, 0, 0, W, H);
  else {
    c.fillStyle = '#e4e4e4';
    c.fillRect(0, 0, LANE_W, H);
    c.fillStyle = '#888';
    c.fillRect(LANE_W - 2, 0, 4, H);
  }
  drawLane(c, v, 0, 0);
  drawLane(c, v, 1, LANE_W);

  text(c, i18n.t('hud.you'), 20, 30, 28, '#222', 'left');
  text(c, i18n.t('hud.cpu'), W - 20, 30, 28, '#222', 'right');
  text(c, `${i18n.t('hud.time')} ${Math.ceil(m.timeLeftMs / 1000)}`, W / 2, 30, 28);
  // control hint, every round
  const hint = m.phase === 'tiebreak' ? i18n.t('tiebreak.banner') : i18n.t(m.def.hintKey);
  text(c, hint, LANE_W / 2, H - 24, 24, '#555');
}

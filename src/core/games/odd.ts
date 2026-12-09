import { Rng } from '../rng';
import type { MiniGameDef, OddLane, OddView, TapInput } from '../types';
import { TimedGame } from './base';

export const ODD_COLS = 4;
export const ODD_ROWS = 3;
export const ODD_COLOURS = 5;
const LOCKOUT_MS = 700;

/** Puzzle n of a seed: every cell one colour except a single odd one. Same for both lanes. */
export function oddPuzzle(seed: number, n: number): { cells: number[]; odd: number } {
  const rng = new Rng((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0);
  const base = rng.int(0, ODD_COLOURS - 1);
  const other = (base + rng.int(1, ODD_COLOURS - 1)) % ODD_COLOURS;
  const odd = rng.int(0, ODD_COLS * ODD_ROWS - 1);
  const cells = Array.from({ length: ODD_COLS * ODD_ROWS }, (_, i) => (i === odd ? other : base));
  return { cells, odd };
}

class OddGame extends TimedGame {
  private readonly puzzle: [number, number] = [0, 0];
  private readonly lock: [number, number] = [0, 0];

  constructor(private readonly seed: number) {
    super(odd.durationMs);
  }

  protected onStep(dtMs: number, taps: readonly TapInput[]): void {
    for (const l of [0, 1] as const) this.lock[l] = Math.max(0, this.lock[l] - dtMs);
    for (const t of taps) {
      if (this.lock[t.lane] > 0) continue;
      const col = Math.min(ODD_COLS - 1, Math.floor(t.x * ODD_COLS));
      const row = Math.min(ODD_ROWS - 1, Math.floor(t.y * ODD_ROWS));
      const hit = row * ODD_COLS + col;
      if (hit === oddPuzzle(this.seed, this.puzzle[t.lane]).odd) {
        this.s[t.lane]++;
        this.puzzle[t.lane]++;
      } else {
        this.s[t.lane] = Math.max(0, this.s[t.lane] - 1);
        this.lock[t.lane] = LOCKOUT_MS;
      }
    }
  }

  view(): OddView {
    const lane = (l: 0 | 1): OddLane => ({
      cols: ODD_COLS,
      rows: ODD_ROWS,
      cells: oddPuzzle(this.seed, this.puzzle[l]).cells,
      score: this.s[l],
      lockedOut: this.lock[l] > 0,
      puzzle: this.puzzle[l],
    });
    return { kind: 'odd', lanes: [lane(0), lane(1)] };
  }
}

export const odd: MiniGameDef = {
  id: 'odd',
  titleKey: 'game.odd.title',
  verbKey: 'game.odd.verb',
  hintKey: 'game.odd.hint',
  durationMs: 20_000,
  create: (seed) => new OddGame(seed),
};

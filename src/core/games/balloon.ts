import { Rng } from '../rng';
import type { Difficulty, MiniGameDef } from '../types';
import { TimedGame } from './base';
import { mashBrain } from './cpu-kit';

export interface BalloonView {
  kind: 'balloon';
  lanes: [{ inflate: number; pops: number }, { inflate: number; pops: number }];
}

const CPU_TAPS_PER_SECOND = { easy: 3, normal: 5, hard: 7 } satisfies Record<Difficulty, number>;

const POP_COUNT = 200;

class BalloonGame extends TimedGame {
  /** Taps needed per balloon; the same list for both lanes so the round is fair. */
  private readonly needed: number[];
  private readonly taps: [number, number] = [0, 0];
  private readonly idx: [number, number] = [0, 0];

  constructor(seed: number) {
    super(balloon.durationMs, balloon.scoreCap);
    const rng = new Rng(seed);
    this.needed = Array.from({ length: POP_COUNT }, () => rng.int(8, 14));
  }

  protected onStep(_dt: number, taps: readonly { lane: 0 | 1 }[]): void {
    for (const t of taps) {
      const l = t.lane;
      this.taps[l]++;
      if (this.taps[l] >= (this.needed[this.idx[l]] ?? Infinity)) {
        this.taps[l] = 0;
        this.idx[l]++;
        this.s[l]++;
      }
    }
  }

  view(): BalloonView {
    const lane = (l: 0 | 1) => ({
      inflate: this.taps[l] / (this.needed[this.idx[l]] ?? 1),
      pops: this.s[l],
    });
    return { kind: 'balloon', lanes: [lane(0), lane(1)] };
  }
}

export const balloon: MiniGameDef = {
  id: 'balloon',
  titleKey: 'game.balloon.title',
  verbKey: 'game.balloon.verb',
  hintKey: 'game.balloon.hint',
  durationMs: 10_000,
  scoreCap: 6, // pops; a fast masher gets there in about 8 s
  cpu: (d, seed) => mashBrain(CPU_TAPS_PER_SECOND[d], seed),
  create: (seed) => new BalloonGame(seed),
};

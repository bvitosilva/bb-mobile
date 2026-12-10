import type { Difficulty, MiniGameDef, TapInput } from '../types';
import { TimedGame } from './base';
import { cpuRng, cpuTap, RateTapper } from './cpu-kit';

type Side = 'left' | 'right';

export interface LadderLane {
  rungs: number;
  lastSide: Side | null;
}
export interface LadderView {
  kind: 'ladder';
  lanes: [LadderLane, LadderLane];
}

const CPU_TAPS_PER_SECOND = { easy: 3, normal: 5, hard: 7 } satisfies Record<Difficulty, number>;
/** Chance that a CPU tap lands on the same side as the last one, so it doesn't climb. */
const CPU_STUMBLE_CHANCE = { easy: 0.15, normal: 0.08, hard: 0.03 } satisfies Record<Difficulty, number>;

class LadderGame extends TimedGame {
  private readonly last: [Side | null, Side | null] = [null, null];

  constructor() {
    super(ladder.durationMs, ladder.scoreCap);
  }

  protected onStep(_dt: number, taps: readonly TapInput[]): void {
    for (const t of taps) {
      const side: Side = t.x < 0.5 ? 'left' : 'right';
      if (this.last[t.lane] !== side) this.s[t.lane]++; // must alternate to climb
      this.last[t.lane] = side;
    }
  }

  view(): LadderView {
    return {
      kind: 'ladder',
      lanes: [
        { rungs: this.s[0], lastSide: this.last[0] },
        { rungs: this.s[1], lastSide: this.last[1] },
      ],
    };
  }
}

export const ladder: MiniGameDef = {
  id: 'ladder',
  titleKey: 'game.ladder.title',
  verbKey: 'game.ladder.verb',
  hintKey: 'game.ladder.hint',
  durationMs: 10_000,
  scoreCap: 45, // rungs
  cpu(d, seed) {
    const rng = cpuRng(seed);
    const tapper = new RateTapper(CPU_TAPS_PER_SECOND[d], rng);
    let left = true;
    return {
      act: (_g, dt) =>
        Array.from({ length: tapper.take(dt) }, () => {
          if (rng.next() >= CPU_STUMBLE_CHANCE[d]) left = !left;
          return cpuTap(left ? 0.1 : 0.9);
        }),
    };
  },
  create: () => new LadderGame(),
};

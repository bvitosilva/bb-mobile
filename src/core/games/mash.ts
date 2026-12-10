import type { Difficulty, MiniGameDef, TapInput } from '../types';
import { TimedGame } from './base';
import { mashBrain } from './cpu-kit';

export interface MashView {
  kind: 'mash';
  lanes: [{ taps: number }, { taps: number }];
}

const CPU_TAPS_PER_SECOND = { easy: 4, normal: 7, hard: 10 } satisfies Record<Difficulty, number>;

/** 5 second tap-mash used as the tie-breaker. Not part of the Free Play list. */
class MashGame extends TimedGame {
  constructor() {
    super(mash.durationMs, mash.scoreCap);
  }
  protected onStep(_dt: number, taps: readonly TapInput[]): void {
    for (const t of taps) this.s[t.lane]++;
  }
  view(): MashView {
    return { kind: 'mash', lanes: [{ taps: this.s[0] }, { taps: this.s[1] }] };
  }
}

export const mash: MiniGameDef = {
  id: 'mash',
  titleKey: 'game.mash.title',
  verbKey: 'game.mash.verb',
  hintKey: 'game.mash.hint',
  durationMs: 5000,
  scoreCap: 110, // taps; about 21 taps/s for 5 s, so the timer ends it
  cpu: (d, seed) => mashBrain(CPU_TAPS_PER_SECOND[d], seed),
  create: () => new MashGame(),
};

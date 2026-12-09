import type { LadderView, MiniGameDef, TapInput } from '../types';
import { TimedGame } from './base';

type Side = 'left' | 'right';

class LadderGame extends TimedGame {
  private readonly last: [Side | null, Side | null] = [null, null];

  constructor() {
    super(ladder.durationMs);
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
  durationMs: 15_000,
  create: () => new LadderGame(),
};

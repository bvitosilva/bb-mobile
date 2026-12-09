import type { GameView, MiniGameDef, TapInput } from '../types';
import { TimedGame } from './base';

/** 5 second tap-mash used as the tie-breaker. Not part of the Free Play list. */
class MashGame extends TimedGame {
  constructor() {
    super(mash.durationMs);
  }
  protected onStep(_dt: number, taps: readonly TapInput[]): void {
    for (const t of taps) this.s[t.lane]++;
  }
  view(): GameView {
    return { kind: 'mash', lanes: [{ taps: this.s[0] }, { taps: this.s[1] }] };
  }
}

export const mash: MiniGameDef = {
  id: 'mash',
  titleKey: 'game.mash.title',
  verbKey: 'game.mash.verb',
  hintKey: 'game.mash.hint',
  durationMs: 5000,
  create: () => new MashGame(),
};

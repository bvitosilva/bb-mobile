import { Rng } from '../rng';
import type { Opponent, TapInput } from '../types';

/** The CPU always plays lane 1. */
export const cpuTap = (x = 0.5, y = 0.5): TapInput => ({ lane: 1, x, y });
export const cpuRng = (seed: number): Rng => new Rng(seed ^ 0xc0ffee);

/**
 * Emits taps at roughly `perSecond` with jitter, and now and then hesitates for about half a
 * second, like a person losing the rhythm. Keeps about 85% of its nominal rate overall.
 */
export class RateTapper {
  private acc = 0;
  private untilHesitation: number;
  private hesitationLeft = 0;
  constructor(
    private readonly perSecond: number,
    private readonly rng: Rng,
  ) {
    this.untilHesitation = this.nextGap();
  }
  private nextGap = () => 1500 + 2000 * this.rng.next();
  take(dtMs: number): number {
    if (this.hesitationLeft > 0) this.hesitationLeft -= dtMs;
    else if ((this.untilHesitation -= dtMs) <= 0) {
      this.hesitationLeft = 350 + 300 * this.rng.next();
      this.untilHesitation = this.nextGap();
    }
    const pace = this.hesitationLeft > 0 ? 0.1 : 1;
    this.acc += ((this.perSecond * pace * dtMs) / 1000) * (0.8 + 0.4 * this.rng.next());
    const n = Math.floor(this.acc);
    this.acc -= n;
    return n;
  }
}

/** A CPU that just taps the middle of its lane at a steady rate. */
export function mashBrain(perSecond: number, seed: number): Opponent {
  const tapper = new RateTapper(perSecond, cpuRng(seed));
  return { act: (_g, dt) => Array.from({ length: tapper.take(dt) }, () => cpuTap()) };
}

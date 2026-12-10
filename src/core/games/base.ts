import type { GameInstance, GameView, TapInput } from '../types';

/**
 * Shared clock handling: elapsed time, finish after durationMs or as soon as a lane reaches the
 * score cap, never score above the cap, ignore input once finished.
 */
export abstract class TimedGame implements GameInstance {
  protected elapsed = 0;
  protected readonly s: [number, number] = [0, 0];

  constructor(
    protected readonly durationMs: number,
    protected readonly scoreCap: number,
  ) {}

  get scores(): readonly [number, number] {
    return this.s;
  }
  get elapsedMs(): number {
    return this.elapsed;
  }
  /** Games that end on their own condition (not a clock) override this. */
  get finished(): boolean {
    return this.elapsed >= this.durationMs || this.s[0] >= this.scoreCap || this.s[1] >= this.scoreCap;
  }

  step(dtMs: number, taps: readonly TapInput[]): void {
    if (this.finished) return;
    this.onStep(dtMs, taps);
    this.s[0] = Math.min(this.s[0], this.scoreCap);
    this.s[1] = Math.min(this.s[1], this.scoreCap);
    this.elapsed += dtMs;
  }

  protected abstract onStep(dtMs: number, taps: readonly TapInput[]): void;
  abstract view(): GameView;
}

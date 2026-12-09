import type { GameInstance, GameView, TapInput } from '../types';

/** Shared clock handling: elapsed time, finish after durationMs, ignore input once finished. */
export abstract class TimedGame implements GameInstance {
  protected elapsed = 0;
  protected readonly s: [number, number] = [0, 0];

  constructor(protected readonly durationMs: number) {}

  get scores(): readonly [number, number] {
    return this.s;
  }
  get elapsedMs(): number {
    return this.elapsed;
  }
  get finished(): boolean {
    return this.elapsed >= this.durationMs;
  }

  step(dtMs: number, taps: readonly TapInput[]): void {
    if (this.finished) return;
    this.onStep(dtMs, taps);
    this.elapsed += dtMs;
  }

  protected abstract onStep(dtMs: number, taps: readonly TapInput[]): void;
  abstract view(): GameView;
}

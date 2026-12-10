import { TapLimiter } from './tap-limiter';
import type { GameInstance, GameView, Lane, Opponent, TapInput } from './types';

export const STEP_MS = 16;
export const INTRO_MS = 3000;

export type RoundPhase = 'intro' | 'play' | 'done';

export interface RoundOptions {
  durationMs: number;
  /** Which lane this device plays. Default 0 (left). */
  localLane?: Lane;
  /** Supplies the other lane's taps. None means that lane stays idle. */
  opponent?: Opponent | null;
}

/** One mini-game played once: flash-card countdown, then fixed steps until the game ends. */
export class Round {
  phase: RoundPhase = 'intro';
  private introElapsed = 0;
  private readonly localLane: Lane;
  private readonly opponent: Opponent | null;
  private readonly limiter = new TapLimiter();

  constructor(
    private readonly game: GameInstance,
    private readonly opts: RoundOptions,
  ) {
    this.localLane = opts.localLane ?? 0;
    this.opponent = opts.opponent ?? null;
  }

  get scores(): readonly [number, number] {
    return this.game.scores;
  }
  get introLeftMs(): number {
    return Math.max(0, INTRO_MS - this.introElapsed);
  }
  get timeLeftMs(): number {
    return Math.max(0, this.opts.durationMs - this.game.elapsedMs);
  }
  view(): GameView {
    return this.game.view();
  }

  /** Finish the round now (the opponent reached the cap). No effect during the flash card. */
  endNow(): void {
    if (this.phase === 'play') this.phase = 'done';
  }

  /** Advance one fixed step with this step's local taps. */
  step(localTaps: readonly TapInput[]): void {
    if (this.phase === 'intro') {
      this.introElapsed += STEP_MS;
      if (this.introElapsed >= INTRO_MS) this.phase = 'play';
      return;
    }
    if (this.phase === 'done') return;
    const mine = localTaps.filter((t) => t.lane === this.localLane);
    const taps = [
      ...mine.slice(0, this.limiter.take(mine.length, STEP_MS)),
      ...(this.opponent ? this.opponent.act(this.game, STEP_MS) : []),
    ];
    this.game.step(STEP_MS, taps);
    if (this.game.finished) this.phase = 'done';
  }
}

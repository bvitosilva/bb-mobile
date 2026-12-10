import type { Difficulty, MiniGameDef, TapInput } from '../types';
import { TimedGame } from './base';
import { cpuRng, cpuTap } from './cpu-kit';

export interface ClockLane {
  /** Degrees, 0 = top. A hand starts at the top and comes back to it exactly at the next hour. */
  angle: number;
  locked: boolean;
}
export interface ClockView {
  kind: 'clock';
  round: number;
  /** The hour to stop on: 1 in the first round (00:00 to 01:00), 2 in the second, and so on. */
  targetHour: number;
  lapMs: number;
  roundElapsedMs: number;
  /** Time until the hand reaches the target hour. */
  msToTarget: number;
  /** True during the short pause after a round, when both stopped hands are shown. */
  showing: boolean;
  lanes: [ClockLane, ClockLane];
}

const FIRST_LAP_MS = 2600;
const LAP_FACTOR = 0.82;
const MIN_LAP_MS = 450;
const SHOW_MS = 600;

/** Each hour passes faster than the last: "ridiculously faster", down to a floor. */
export const lapMs = (round: number): number => Math.max(MIN_LAP_MS, Math.round(FIRST_LAP_MS * LAP_FACTOR ** round));

/** Reaction noise of the CPU in ms, and the chance it freezes and never stops. */
const CPU_NOISE_MS = { easy: 170, normal: 95, hard: 45 } satisfies Record<Difficulty, number>;
const CPU_MISS_CHANCE = { easy: 0.15, normal: 0.07, hard: 0.02 } satisfies Record<Difficulty, number>;

/**
 * Each round the hand runs from H:00 to H+1:00. Whoever stops it closer to H+1:00 wins a point.
 * Ends when a player reaches the cap or the timer runs out (base class).
 */
class ClockGame extends TimedGame {
  private round = 0;
  private roundElapsed = 0;
  private showLeft = 0;
  private showing = false;
  private readonly locked: [boolean, boolean] = [false, false];
  private readonly stoppedAt: [number, number] = [0, 0];

  constructor() {
    super(clock.durationMs, clock.scoreCap);
  }

  protected onStep(dtMs: number, taps: readonly TapInput[]): void {
    if (this.showing) {
      this.showLeft -= dtMs;
      if (this.showLeft <= 0) this.nextRound();
      return;
    }
    for (const t of taps) {
      if (this.locked[t.lane]) continue;
      this.locked[t.lane] = true;
      this.stoppedAt[t.lane] = this.roundElapsed;
    }
    this.roundElapsed = Math.min(this.roundElapsed + dtMs, lapMs(this.round));
    if ((this.locked[0] && this.locked[1]) || this.roundElapsed >= lapMs(this.round)) this.resolve();
  }

  /** Error in ms: how long before the hour the hand was stopped. A hand never stopped is the worst. */
  private error(lane: 0 | 1): number {
    return this.locked[lane] ? lapMs(this.round) - this.stoppedAt[lane] : Infinity;
  }

  private resolve(): void {
    const [a, b] = [this.error(0), this.error(1)];
    if (a < b) this.s[0]++;
    else if (b < a) this.s[1]++;
    this.showing = true;
    this.showLeft = SHOW_MS;
  }

  private nextRound(): void {
    this.round++;
    this.roundElapsed = 0;
    this.showing = false;
    this.locked[0] = this.locked[1] = false;
  }

  view(): ClockView {
    const lap = lapMs(this.round);
    const lane = (l: 0 | 1): ClockLane => ({
      angle: ((this.locked[l] ? this.stoppedAt[l] : this.roundElapsed) / lap) * 360,
      locked: this.locked[l],
    });
    return {
      kind: 'clock',
      round: this.round,
      targetHour: this.round + 1,
      lapMs: lap,
      roundElapsedMs: this.roundElapsed,
      msToTarget: lap - this.roundElapsed,
      showing: this.showing,
      lanes: [lane(0), lane(1)],
    };
  }
}

export const clock: MiniGameDef = {
  id: 'clock',
  titleKey: 'game.clock.title',
  verbKey: 'game.clock.verb',
  hintKey: 'game.clock.hint',
  durationMs: 20_000,
  scoreCap: 5, // rounds won
  cpu(d, seed) {
    const rng = cpuRng(seed);
    let round = -1;
    let stopAt: number | null = null;
    return {
      act(g) {
        const v = g.view();
        if (v.kind !== 'clock' || v.showing) return [];
        if (v.round !== round) {
          round = v.round;
          // aims for the hour but always stops a little early, like a person; sometimes freezes
          stopAt = rng.next() < CPU_MISS_CHANCE[d] ? null : v.lapMs - Math.abs(rng.next() * 2 - 1) * CPU_NOISE_MS[d] * 1.5;
        }
        return stopAt !== null && !v.lanes[1].locked && v.roundElapsedMs >= stopAt ? [cpuTap()] : [];
      },
    };
  },
  create: () => new ClockGame(),
};

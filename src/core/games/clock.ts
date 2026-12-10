import { Rng } from '../rng';
import type { Difficulty, GameInstance, MiniGameDef, TapInput } from '../types';
import { cpuRng, cpuTap } from './cpu-kit';

export interface ClockLane {
  angle: number; // degrees, 0 = target (12 o'clock)
  locked: boolean;
  lastScore: number | null;
}
export interface ClockView {
  kind: 'clock';
  round: number;
  rounds: number;
  periodMs: number;
  roundElapsedMs: number;
  /** Time until the hand next reaches the target. */
  msToTarget: number;
  lanes: [ClockLane, ClockLane];
}

/** How far off (ms) the CPU taps, at most. */
const CPU_ERROR_MS = { easy: 300, normal: 150, hard: 40 } satisfies Record<Difficulty, number>;

export const CLOCK_PERIODS_MS = [1600, 1300, 1000] as const;
const ROUND_TIMEOUT_MS = 4000;
const PAUSE_AFTER_LOCK_MS = 500;

/** Degrees between a hand angle and the target at 0. */
export const angleError = (deg: number): number => {
  const a = ((deg % 360) + 360) % 360;
  return Math.min(a, 360 - a);
};
export const scoreForAngle = (deg: number): number => Math.round(100 - (100 * angleError(deg)) / 180);

class ClockGame implements GameInstance {
  /** Where in its cycle the hand starts each round (25%-75% of a period), so tapping at once never scores. */
  private readonly offsets: number[];
  private elapsed = 0;
  private round = 0;
  private roundElapsed = 0;
  private allLockedFor = 0;
  private readonly s: [number, number] = [0, 0];
  private readonly locked: [boolean, boolean] = [false, false];
  private readonly last: [number | null, number | null] = [null, null];
  private readonly frozen: [number, number] = [0, 0];

  constructor(seed: number) {
    const rng = new Rng(seed);
    this.offsets = CLOCK_PERIODS_MS.map((p) => Math.round(p * (0.25 + 0.5 * rng.next())));
  }

  get scores(): readonly [number, number] {
    return this.s;
  }
  get elapsedMs(): number {
    return this.elapsed;
  }
  get finished(): boolean {
    return this.round >= CLOCK_PERIODS_MS.length;
  }

  private period(): number {
    return CLOCK_PERIODS_MS[Math.min(this.round, CLOCK_PERIODS_MS.length - 1)] ?? 1000;
  }
  private offset(): number {
    return this.offsets[Math.min(this.round, this.offsets.length - 1)] ?? 0;
  }
  private angle(): number {
    return (((this.roundElapsed + this.offset()) % this.period()) / this.period()) * 360;
  }

  step(dtMs: number, taps: readonly TapInput[]): void {
    if (this.finished) return;
    for (const t of taps) {
      if (this.locked[t.lane]) continue;
      const pts = scoreForAngle(this.angle());
      this.locked[t.lane] = true;
      this.last[t.lane] = pts;
      this.frozen[t.lane] = this.angle();
      this.s[t.lane] += pts;
    }
    this.elapsed += dtMs;
    this.roundElapsed += dtMs;
    if (this.locked[0] && this.locked[1]) this.allLockedFor += dtMs;
    if (this.allLockedFor >= PAUSE_AFTER_LOCK_MS || this.roundElapsed >= ROUND_TIMEOUT_MS) this.nextRound();
  }

  private nextRound(): void {
    this.round++;
    this.roundElapsed = 0;
    this.allLockedFor = 0;
    this.locked[0] = this.locked[1] = false;
    this.last[0] = this.last[1] = null;
  }

  view(): ClockView {
    const lane = (l: 0 | 1): ClockLane => ({
      angle: this.locked[l] ? this.frozen[l] : this.angle(),
      locked: this.locked[l],
      lastScore: this.last[l],
    });
    return {
      kind: 'clock',
      round: this.round,
      rounds: CLOCK_PERIODS_MS.length,
      periodMs: this.period(),
      roundElapsedMs: this.roundElapsed,
      msToTarget: this.period() - ((this.roundElapsed + this.offset()) % this.period()),
      lanes: [lane(0), lane(1)],
    };
  }
}

export const clock: MiniGameDef = {
  id: 'clock',
  titleKey: 'game.clock.title',
  verbKey: 'game.clock.verb',
  hintKey: 'game.clock.hint',
  durationMs: 12_000,
  maxScore: 300, // 3 rounds of 100
  cpu(d, seed) {
    const rng = cpuRng(seed);
    let round = -1;
    let target = 0;
    return {
      act(g) {
        const v = g.view();
        if (v.kind !== 'clock') return [];
        if (v.round !== round) {
          round = v.round;
          target = v.roundElapsedMs + v.msToTarget + (rng.next() * 2 - 1) * CPU_ERROR_MS[d]; // aim for the hand reaching 12
        }
        return !v.lanes[1].locked && v.roundElapsedMs >= target ? [cpuTap()] : [];
      },
    };
  },
  create: (seed) => new ClockGame(seed),
};

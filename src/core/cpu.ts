import { Rng } from './rng';
import type { CpuBrain, Difficulty, TapInput } from './types';

const CPU_LANE = 1 as const;
const mid = (x = 0.5, y = 0.5): TapInput => ({ lane: CPU_LANE, x, y });

/** Emits taps at roughly `perSecond`, with jitter. */
class RateTapper {
  private acc = 0;
  constructor(
    private readonly perSecond: number,
    private readonly rng: Rng,
  ) {}
  take(dtMs: number): number {
    this.acc += ((this.perSecond * dtMs) / 1000) * (0.8 + 0.4 * this.rng.next());
    const n = Math.floor(this.acc);
    this.acc -= n;
    return n;
  }
}

const mashRate = { easy: 3, normal: 5, hard: 7 } satisfies Record<Difficulty, number>;
const mashTieRate = { easy: 4, normal: 7, hard: 10 } satisfies Record<Difficulty, number>;
const ladderRate = { easy: 3, normal: 5, hard: 7 } satisfies Record<Difficulty, number>;
const clockErrMs = { easy: 300, normal: 150, hard: 40 } satisfies Record<Difficulty, number>;
const oddDelayMs = { easy: 2500, normal: 1500, hard: 800 } satisfies Record<Difficulty, number>;
const oddMiss = { easy: 0.3, normal: 0.15, hard: 0.05 } satisfies Record<Difficulty, number>;

function mashBrain(rate: number, seed: number): CpuBrain {
  const tapper = new RateTapper(rate, new Rng(seed ^ 0xc0ffee));
  return {
    act: (_g, dt) => Array.from({ length: tapper.take(dt) }, () => mid()),
  };
}

function ladderBrain(d: Difficulty, seed: number): CpuBrain {
  const tapper = new RateTapper(ladderRate[d], new Rng(seed ^ 0xc0ffee));
  let left = true;
  return {
    act: (_g, dt) =>
      Array.from({ length: tapper.take(dt) }, () => {
        left = !left;
        return mid(left ? 0.1 : 0.9);
      }),
  };
}

function clockBrain(d: Difficulty, seed: number): CpuBrain {
  const rng = new Rng(seed ^ 0xc0ffee);
  let round = -1;
  let target = 0;
  return {
    act: (g) => {
      const v = g.view();
      if (v.kind !== 'clock') return [];
      if (v.round !== round) {
        round = v.round;
        target = v.roundElapsedMs + v.msToTarget + (rng.next() * 2 - 1) * clockErrMs[d]; // aim for the hand reaching 12
      }
      return !v.lanes[1].locked && v.roundElapsedMs >= target ? [mid()] : [];
    },
  };
}

function oddBrain(d: Difficulty, seed: number): CpuBrain {
  const rng = new Rng(seed ^ 0xc0ffee);
  let puzzle = -1;
  let wait = 0;
  let delay = 0;
  return {
    act: (g, dt) => {
      const v = g.view();
      if (v.kind !== 'odd') return [];
      const lane = v.lanes[1];
      if (lane.puzzle !== puzzle) {
        puzzle = lane.puzzle;
        wait = 0;
        delay = oddDelayMs[d] * (0.7 + 0.6 * rng.next());
      }
      wait += dt;
      if (lane.lockedOut || wait < delay) return [];
      const oddIdx = lane.cells.findIndex((c) => lane.cells.filter((o) => o === c).length === 1);
      let pick = oddIdx;
      if (rng.next() < oddMiss[d]) pick = (oddIdx + rng.int(1, lane.cells.length - 1)) % lane.cells.length;
      wait = 0;
      delay = oddDelayMs[d] * (0.7 + 0.6 * rng.next());
      return [mid((pick % lane.cols + 0.5) / lane.cols, (Math.floor(pick / lane.cols) + 0.5) / lane.rows)];
    },
  };
}

export function createCpuBrain(gameId: string, d: Difficulty, seed: number): CpuBrain {
  switch (gameId) {
    case 'balloon':
      return mashBrain(mashRate[d], seed);
    case 'mash':
      return mashBrain(mashTieRate[d], seed);
    case 'ladder':
      return ladderBrain(d, seed);
    case 'clock':
      return clockBrain(d, seed);
    case 'odd':
      return oddBrain(d, seed);
    default:
      throw new Error(`No CPU brain for mini-game: ${gameId}`);
  }
}

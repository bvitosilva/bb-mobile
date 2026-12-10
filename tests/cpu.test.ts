import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/core/games';
import { clock } from '../src/core/games/clock';
import type { ClockView } from '../src/core/games/clock';
import { mash } from '../src/core/games/mash';
import type { Difficulty, MiniGameDef } from '../src/core/types';

/** Lane 1 = CPU plays alone; returns its final score. */
function cpuScore(def: MiniGameDef, d: Difficulty, seed: number): number {
  const g = def.create(seed);
  const brain = def.cpu(d, seed);
  let guard = 0;
  while (!g.finished && guard++ < 5000) g.step(16, brain.act(g, 16));
  return g.scores[1];
}
const avg = (def: MiniGameDef, d: Difficulty) => {
  let sum = 0;
  for (let seed = 1; seed <= 8; seed++) sum += cpuScore(def, d, seed);
  return sum / 8;
};

describe('cpu', () => {
  for (const def of [...GAMES, mash]) {
    describe(def.id, () => {
      it('only ever plays lane 1', () => {
        const g = def.create(3);
        const brain = def.cpu('normal', 3);
        for (let i = 0; i < 600 && !g.finished; i++) {
          for (const t of brain.act(g, 16)) expect(t.lane).toBe(1);
          g.step(16, []);
        }
      });
      it('is deterministic for a seed', () => {
        expect(cpuScore(def, 'normal', 4)).toBe(cpuScore(def, 'normal', 4));
      });
      it('scores something on normal', () => {
        expect(avg(def, 'normal')).toBeGreaterThan(0);
      });
      // the clock is won by round points against a rival, so its strength is measured below
      if (def.id !== 'clock')
        it('hard beats easy on average', () => {
          expect(avg(def, 'hard')).toBeGreaterThan(avg(def, 'easy'));
        });
    });
  }

  it('clock: the hard CPU stops closer to the hour than the easy CPU, and sometimes freezes on easy', () => {
    const stats = (d: Difficulty) => {
      let total = 0;
      let stops = 0;
      let rounds = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const g = clock.create(seed);
        const brain = clock.cpu(d, seed);
        let lastRound = -1;
        let counted = false;
        for (let i = 0; i < 1500 && !g.finished; i++) {
          const v = g.view() as ClockView;
          if (v.round !== lastRound) {
            lastRound = v.round;
            counted = false;
            rounds++;
          }
          if (v.lanes[1].locked && !counted) {
            counted = true;
            stops++;
            total += v.lapMs - (v.lanes[1].angle / 360) * v.lapMs;
          }
          g.step(16, brain.act(g, 16));
        }
      }
      return { avgErrorMs: total / stops, stopRate: stops / rounds };
    };
    const easy = stats('easy');
    const hard = stats('hard');
    expect(hard.avgErrorMs).toBeLessThan(easy.avgErrorMs);
    expect(easy.stopRate).toBeLessThan(1);
    expect(hard.stopRate).toBeGreaterThan(easy.stopRate);
  });
});

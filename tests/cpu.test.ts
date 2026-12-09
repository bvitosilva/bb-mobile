import { describe, expect, it } from 'vitest';
import { createCpuBrain } from '../src/core/cpu';
import { GAMES } from '../src/core/games';
import { mash } from '../src/core/games/mash';
import type { Difficulty, MiniGameDef } from '../src/core/types';

/** Lane 1 = CPU plays alone; returns its final score. */
function cpuScore(def: MiniGameDef, d: Difficulty, seed: number): number {
  const g = def.create(seed);
  const brain = createCpuBrain(def.id, d, seed);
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
        const brain = createCpuBrain(def.id, 'normal', 3);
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
      it('hard beats easy on average', () => {
        expect(avg(def, 'hard')).toBeGreaterThan(avg(def, 'easy'));
      });
    });
  }

  it('throws on an unknown game id', () => {
    expect(() => createCpuBrain('nope', 'easy', 1)).toThrow();
  });
});

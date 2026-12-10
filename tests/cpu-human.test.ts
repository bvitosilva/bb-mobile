import { describe, expect, it } from 'vitest';
import { cpuRng, RateTapper } from '../src/core/games/cpu-kit';
import { ladder } from '../src/core/games/ladder';
import type { TapInput } from '../src/core/types';

describe('CPU acts like a human (GDD 17)', () => {
  it('RateTapper hesitates now and then but keeps roughly its average rate', () => {
    const t = new RateTapper(8, cpuRng(5));
    const perStep: number[] = [];
    for (let i = 0; i < 1250; i++) perStep.push(t.take(16)); // 20 s
    const total = perStep.reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(8 * 20 * 0.7);
    expect(total).toBeLessThan(8 * 20 * 1.1);
    // some 400 ms window has at most one tap: a visible hesitation
    let quiet = 0;
    for (let i = 0; i + 25 <= perStep.length; i++) if (perStep.slice(i, i + 25).reduce((a, b) => a + b, 0) <= 1) quiet++;
    expect(quiet).toBeGreaterThan(0);
  });

  it('the ladder CPU sometimes taps the same side twice (a stumble), more often on easy than hard', () => {
    const stumbles = (d: 'easy' | 'hard') => {
      let n = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const g = ladder.create(seed);
        const brain = ladder.cpu(d, seed);
        let last: TapInput | null = null;
        for (let i = 0; i < 700; i++) {
          const taps = brain.act(g, 16);
          for (const t of taps) {
            if (last && (last.x < 0.5) === (t.x < 0.5)) n++;
            last = t;
          }
        }
      }
      return n;
    };
    expect(stumbles('easy')).toBeGreaterThan(0);
    expect(stumbles('easy')).toBeGreaterThan(stumbles('hard'));
  });
});

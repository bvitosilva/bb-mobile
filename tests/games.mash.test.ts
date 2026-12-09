import { describe, expect, it } from 'vitest';
import { mash } from '../src/core/games/mash';

describe('mash tie-breaker', () => {
  it('lasts 5 seconds', () => {
    expect(mash.durationMs).toBe(5000);
  });
  it('counts taps per lane', () => {
    const g = mash.create(1);
    g.step(16, [{ lane: 0, x: 0.5, y: 0.5 }, { lane: 0, x: 0.5, y: 0.5 }, { lane: 1, x: 0.5, y: 0.5 }]);
    expect(g.scores).toEqual([2, 1]);
  });
  it('ignores taps after the end', () => {
    const g = mash.create(1);
    for (let i = 0; i < Math.ceil(5000 / 16); i++) g.step(16, []);
    g.step(16, [{ lane: 0, x: 0.5, y: 0.5 }]);
    expect(g.scores).toEqual([0, 0]);
  });
});

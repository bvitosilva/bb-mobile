import { describe, expect, it } from 'vitest';
import { ladder } from '../src/core/games/ladder';
import type { LadderView } from '../src/core/games/ladder';
import type { TapInput } from '../src/core/types';

const at = (lane: 0 | 1, x: number): TapInput => ({ lane, x, y: 0.5 });
const L = (lane: 0 | 1) => at(lane, 0.1);
const R = (lane: 0 | 1) => at(lane, 0.9);

describe('ladder', () => {
  it('alternating left and right climbs one rung per tap', () => {
    const g = ladder.create(1);
    g.step(16, [L(0)]);
    g.step(16, [R(0)]);
    g.step(16, [L(0)]);
    expect(g.scores[0]).toBe(3);
  });

  it('tapping the same side twice does not climb', () => {
    const g = ladder.create(1);
    g.step(16, [L(0)]);
    g.step(16, [L(0)]);
    g.step(16, [L(0)]);
    expect(g.scores[0]).toBe(1);
  });

  it('lanes are independent', () => {
    const g = ladder.create(1);
    g.step(16, [L(0), R(1)]);
    g.step(16, [R(0)]);
    expect(g.scores).toEqual([2, 1]);
    expect((g.view() as LadderView).lanes[0].lastSide).toBe('right');
  });

  it('finishes after durationMs and then ignores taps', () => {
    const g = ladder.create(1);
    for (let i = 0; i < Math.ceil(ladder.durationMs / 16); i++) g.step(16, []);
    expect(g.finished).toBe(true);
    g.step(16, [L(0)]);
    expect(g.scores[0]).toBe(0);
  });
});

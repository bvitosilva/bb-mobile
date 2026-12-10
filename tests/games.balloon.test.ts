import { describe, expect, it } from 'vitest';
import { balloon } from '../src/core/games/balloon';
import type { BalloonView } from '../src/core/games/balloon';
import type { TapInput } from '../src/core/types';

const tap = (lane: 0 | 1): TapInput => ({ lane, x: 0.5, y: 0.5 });
const view = (g: ReturnType<typeof balloon.create>) => g.view() as BalloonView;

describe('balloon', () => {
  it('starts at zero', () => {
    const g = balloon.create(1);
    expect(g.scores).toEqual([0, 0]);
    expect(g.finished).toBe(false);
  });

  it('taps inflate the balloon of that lane only', () => {
    const g = balloon.create(1);
    g.step(16, [tap(0)]);
    expect(view(g).lanes[0].inflate).toBeGreaterThan(0);
    expect(view(g).lanes[1].inflate).toBe(0);
  });

  it('enough taps pop the balloon and score a point', () => {
    const g = balloon.create(1);
    for (let i = 0; i < 30; i++) g.step(16, [tap(0)]);
    expect(g.scores[0]).toBeGreaterThanOrEqual(1);
    expect(g.scores[1]).toBe(0);
  });

  it('both lanes face the same balloon sizes for a seed (fair)', () => {
    const a = balloon.create(9);
    for (let i = 0; i < 40; i++) a.step(16, [tap(0), tap(1)]);
    expect(a.scores[0]).toBe(a.scores[1]);
  });

  it('finishes after durationMs and then ignores taps', () => {
    const g = balloon.create(1);
    const steps = Math.ceil(balloon.durationMs / 16);
    for (let i = 0; i < steps; i++) g.step(16, []);
    expect(g.finished).toBe(true);
    const before = [...g.scores];
    for (let i = 0; i < 30; i++) g.step(16, [tap(0)]);
    expect([...g.scores]).toEqual(before);
  });

  it('is deterministic for the same seed and inputs', () => {
    const run = () => {
      const g = balloon.create(5);
      for (let i = 0; i < 300; i++) g.step(16, i % 2 ? [tap(0)] : [tap(1)]);
      return JSON.stringify([g.scores, g.view()]);
    };
    expect(run()).toBe(run());
  });
});

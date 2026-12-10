import { describe, expect, it } from 'vitest';
import { angleError, clock } from '../src/core/games/clock';
import type { ClockView } from '../src/core/games/clock';
import type { TapInput } from '../src/core/types';

const tap = (lane: 0 | 1): TapInput => ({ lane, x: 0.5, y: 0.5 });
const view = (g: ReturnType<typeof clock.create>) => g.view() as ClockView;

/** Step until the hand of lane 0 is as close as possible to `target` degrees, within the current period. */
function stepUntilAngleNear(g: ReturnType<typeof clock.create>, targetDeg: number) {
  let best = Infinity;
  for (let i = 0; i < 400; i++) {
    const a = view(g).lanes[0].angle;
    const d = Math.abs(a - targetDeg);
    if (d < 4) return;
    best = Math.min(best, d);
    g.step(16, []);
  }
  throw new Error(`never near ${targetDeg}, best ${best}`);
}

describe('clock stopper', () => {
  it('a tap right when the hand is at the target scores near the maximum', () => {
    const g = clock.create(1);
    const wait = view(g).msToTarget;
    for (let i = 0; i < Math.round(wait / 16); i++) g.step(16, []);
    g.step(16, [tap(0)]);
    expect(g.scores[0]).toBeGreaterThan(90);
  });

  it('a tap with the hand opposite the target scores near zero', () => {
    const g = clock.create(1);
    stepUntilAngleNear(g, 180);
    g.step(16, [tap(0)]);
    expect(g.scores[0]).toBeLessThan(10);
  });

  it('a lane can only lock once per round', () => {
    const g = clock.create(1);
    g.step(16, [tap(0)]);
    const first = g.scores[0];
    g.step(16, [tap(0)]);
    expect(g.scores[0]).toBe(first);
    expect(view(g).lanes[0].locked).toBe(true);
  });

  it('lanes lock independently', () => {
    const g = clock.create(1);
    g.step(16, [tap(0)]);
    expect(view(g).lanes[1].locked).toBe(false);
  });

  it('moves to the next round, unlocking the lanes, once everyone tapped', () => {
    const g = clock.create(1);
    g.step(16, [tap(0), tap(1)]);
    for (let i = 0; i < 100 && view(g).round === 0; i++) g.step(16, []);
    expect(view(g).round).toBe(1);
    expect(view(g).lanes[0].locked).toBe(false);
  });

  it('a missed round scores zero and the game still ends', () => {
    const g = clock.create(1);
    let guard = 0;
    while (!g.finished && guard++ < 10_000) g.step(16, []);
    expect(g.finished).toBe(true);
    expect(g.scores).toEqual([0, 0]);
  });

  it('a stopped hand stays frozen at the angle it was stopped at', () => {
    const g = clock.create(1);
    for (let i = 0; i < 70; i++) g.step(16, []); // hand past 180 degrees
    const at = view(g).lanes[0].angle;
    g.step(16, [tap(0)]);
    for (let i = 0; i < 5; i++) g.step(16, []);
    expect(view(g).lanes[0].angle).toBeCloseTo(at, 5);
  });

  it('tapping the instant a round starts is not a perfect score (the hand starts at a seeded offset)', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const g = clock.create(seed);
      while (!g.finished) g.step(16, [tap(0)]); // spam from the first step of every round
      expect(g.scores[0], `seed ${seed}`).toBeLessThanOrEqual(150);
    }
  });

  it('both lanes see the same starting hand (fair)', () => {
    const v = view(clock.create(3));
    expect(v.lanes[0].angle).toBe(v.lanes[1].angle);
  });

  it('msToTarget says when the hand next reaches 12 o\'clock', () => {
    const g = clock.create(5);
    const wait = view(g).msToTarget;
    expect(wait).toBeGreaterThan(0);
    for (let i = 0; i < Math.round(wait / 16); i++) g.step(16, []);
    expect(angleError(view(g).lanes[0].angle)).toBeLessThan(6);
  });
});

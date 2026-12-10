import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/core/games';
import { balloon } from '../src/core/games/balloon';
import { ladder } from '../src/core/games/ladder';
import { mash } from '../src/core/games/mash';
import { odd, oddIndex } from '../src/core/games/odd';
import type { OddView } from '../src/core/games/odd';
import type { GameInstance, MiniGameDef, TapInput } from '../src/core/types';

const tap = (lane: 0 | 1, x = 0.5): TapInput => ({ lane, x, y: 0.5 });
const L = (lane: 0 | 1) => tap(lane, 0.1);
const R = (lane: 0 | 1) => tap(lane, 0.9);

/** Run lane 0 with `taps(step)` until the game ends; lane 1 idle. */
function playUntilEnd(g: GameInstance, taps: (g: GameInstance, i: number) => TapInput[]) {
  let i = 0;
  while (!g.finished && i < 3000) g.step(16, taps(g, i++));
  return i * 16;
}
const oddTap = (g: GameInstance): TapInput[] => {
  const lane = (g.view() as OddView).lanes[0];
  const i = oddIndex(lane.cells);
  return [{ lane: 0, x: ((i % lane.cols) + 0.5) / lane.cols, y: (Math.floor(i / lane.cols) + 0.5) / lane.rows }];
};

describe('score caps (GDD 17: reaching the cap ends the round early)', () => {
  it('every game declares a positive whole-number cap', () => {
    for (const g of [...GAMES, mash]) expect(Number.isInteger(g.scoreCap) && g.scoreCap > 0, g.id).toBe(true);
  });

  it('balloon and ladder last at most 10 s (GDD 13)', () => {
    expect(balloon.durationMs).toBe(10_000);
    expect(ladder.durationMs).toBe(10_000);
  });

  const cases: [MiniGameDef, (g: GameInstance, i: number) => TapInput[]][] = [
    [balloon, () => [tap(0)]],
    [ladder, (_g, i) => [i % 2 ? L(0) : R(0)]],
    [odd, oddTap],
  ];
  for (const [def, taps] of cases) {
    it(`${def.id}: hitting the cap ends the round early with exactly the cap`, () => {
      const g = def.create(2);
      const ms = playUntilEnd(g, taps);
      expect(g.scores[0]).toBe(def.scoreCap);
      expect(g.scores[1]).toBe(0);
      expect(ms).toBeLessThan(def.durationMs);
    });
  }

  it('the score never goes above the cap, even with many taps in one step', () => {
    const g = ladder.create(1);
    g.step(16, Array.from({ length: 200 }, (_, i) => (i % 2 ? L(0) : R(0))));
    expect(g.scores[0]).toBeLessThanOrEqual(ladder.scoreCap);
    const b = balloon.create(1);
    b.step(16, Array.from({ length: 500 }, () => tap(0)));
    expect(b.scores[0]).toBe(balloon.scoreCap);
    expect(b.finished).toBe(true);
  });

  it('when both reach the cap in the same step, both scores equal the cap (a tie)', () => {
    const g = balloon.create(1);
    g.step(16, [...Array.from({ length: 500 }, () => tap(0)), ...Array.from({ length: 500 }, () => tap(1))]);
    expect(g.scores).toEqual([balloon.scoreCap, balloon.scoreCap]);
  });

  it('the lane that gets there first ends the round for the other lane too', () => {
    const g = balloon.create(1);
    let i = 0;
    while (!g.finished && i++ < 3000) g.step(16, [tap(0), ...(i % 3 === 0 ? [tap(1)] : [])]);
    expect(g.scores[0]).toBe(balloon.scoreCap);
    expect(g.scores[1]).toBeLessThan(balloon.scoreCap);
  });
});

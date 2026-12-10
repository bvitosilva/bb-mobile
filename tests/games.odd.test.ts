import { describe, expect, it } from 'vitest';
import { odd } from '../src/core/games/odd';
import type { OddView } from '../src/core/games/odd';
import type { TapInput } from '../src/core/types';

const view = (g: ReturnType<typeof odd.create>) => g.view() as OddView;

/** Centre of the cell at index i in lane l. */
function cellTap(g: ReturnType<typeof odd.create>, lane: 0 | 1, i: number): TapInput {
  const { cols, rows } = view(g).lanes[lane];
  return { lane, x: ((i % cols) + 0.5) / cols, y: (Math.floor(i / cols) + 0.5) / rows };
}
/** The index of the cell whose colour appears exactly once. */
function oddIndex(g: ReturnType<typeof odd.create>, lane: 0 | 1): number {
  const cells = view(g).lanes[lane].cells;
  return cells.findIndex((c) => cells.filter((d) => d === c).length === 1);
}

describe('odd one out', () => {
  it('every puzzle has exactly one odd cell', () => {
    const g = odd.create(11);
    const cells = view(g).lanes[0].cells;
    expect(oddIndex(g, 0)).toBeGreaterThanOrEqual(0);
    expect(cells.filter((c) => cells.filter((d) => d === c).length === 1)).toHaveLength(1);
  });

  it('both lanes start with the same puzzle (fair)', () => {
    const g = odd.create(11);
    expect(view(g).lanes[0].cells).toEqual(view(g).lanes[1].cells);
  });

  it('tapping the odd cell scores and shows the next puzzle', () => {
    const g = odd.create(11);
    const before = view(g).lanes[0].cells;
    g.step(16, [cellTap(g, 0, oddIndex(g, 0))]);
    expect(g.scores[0]).toBe(1);
    expect(view(g).lanes[0].puzzle).toBe(1);
    expect(view(g).lanes[0].cells).not.toEqual(before);
    expect(view(g).lanes[1].puzzle).toBe(0);
  });

  it('a wrong tap costs nothing at zero, locks the lane briefly, then unlocks', () => {
    const g = odd.create(11);
    const wrong = (oddIndex(g, 0) + 1) % view(g).lanes[0].cells.length;
    g.step(16, [cellTap(g, 0, wrong)]);
    expect(g.scores[0]).toBe(0);
    expect(view(g).lanes[0].lockedOut).toBe(true);
    // taps while locked are ignored
    g.step(16, [cellTap(g, 0, oddIndex(g, 0))]);
    expect(g.scores[0]).toBe(0);
    for (let i = 0; i < 60; i++) g.step(16, []);
    expect(view(g).lanes[0].lockedOut).toBe(false);
  });

  it('a wrong tap removes a point when you have one', () => {
    const g = odd.create(11);
    g.step(16, [cellTap(g, 0, oddIndex(g, 0))]);
    const wrong = (oddIndex(g, 0) + 1) % view(g).lanes[0].cells.length;
    g.step(16, [cellTap(g, 0, wrong)]);
    expect(g.scores[0]).toBe(0);
  });

  it('is deterministic per seed and differs between seeds', () => {
    expect(view(odd.create(1)).lanes[0].cells).toEqual(view(odd.create(1)).lanes[0].cells);
    expect(view(odd.create(1)).lanes[0].cells).not.toEqual(view(odd.create(2)).lanes[0].cells);
  });

  it('finishes after durationMs', () => {
    const g = odd.create(1);
    for (let i = 0; i < Math.ceil(odd.durationMs / 16); i++) g.step(16, []);
    expect(g.finished).toBe(true);
  });
});

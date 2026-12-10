import { describe, expect, it } from 'vitest';
import { GAMES, getGame } from '../src/core/games';
import { mash } from '../src/core/games/mash';
import { oddIndex } from '../src/core/games/odd';
import type { MiniGameDef, TapInput } from '../src/core/types';

describe('game registry', () => {
  it('has 4 playable mini-games with unique ids', () => {
    expect(GAMES).toHaveLength(4);
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(4);
  });
  it('every game lasts 10-30 seconds', () => {
    for (const g of GAMES) {
      expect(g.durationMs).toBeGreaterThanOrEqual(10_000);
      expect(g.durationMs).toBeLessThanOrEqual(30_000);
    }
  });
  it('getGame finds by id and throws on unknown', () => {
    expect(getGame('odd').id).toBe('odd');
    expect(() => getGame('nope')).toThrow();
  });

  it('every game owns a CPU brain and a score ceiling', () => {
    for (const g of [...GAMES, mash]) {
      expect(typeof g.cpu, g.id).toBe('function');
      expect(g.scoreCap, g.id).toBeGreaterThan(0);
    }
  });

  it('oddIndex finds the one cell with a unique colour', () => {
    expect(oddIndex([1, 1, 2, 1])).toBe(2);
  });

  /** Plays lane 0 as fast as a very generous human could: about 21 taps per second (one every 48 ms), perfectly aimed. */
  function superhuman(def: MiniGameDef): number {
    const g = def.create(3);
    let step = 0;
    while (!g.finished && step < 5000) {
      const taps: TapInput[] = [];
      const v = g.view();
      // odd: finding the odd square takes sight, so allow one perfect tap every 144 ms; the rest, one every 48 ms
      if (v.kind === 'odd' ? step % 9 === 0 : step % 3 === 0) {
        if (v.kind === 'odd') {
          const i = oddIndex(v.lanes[0].cells);
          taps.push({ lane: 0, x: ((i % v.lanes[0].cols) + 0.5) / v.lanes[0].cols, y: (Math.floor(i / v.lanes[0].cols) + 0.5) / v.lanes[0].rows });
        } else if (v.kind === 'ladder') taps.push({ lane: 0, x: (step / 3) % 2 === 0 ? 0.1 : 0.9, y: 0.5 });
        else if (v.kind === 'clock') {
          if (v.msToTarget < 20) taps.push({ lane: 0, x: 0.5, y: 0.5 });
        } else taps.push({ lane: 0, x: 0.5, y: 0.5 });
      }
      g.step(16, taps);
      step++;
    }
    return g.scores[0];
  }

  it('scoreCap is not beatable by a superhuman player (so the server can reject anything above it)', () => {
    for (const g of [...GAMES, mash]) expect(superhuman(g), g.id).toBeLessThanOrEqual(g.scoreCap);
  });
});

import { describe, expect, it } from 'vitest';
import { GAMES, getGame } from '../src/core/games';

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
});

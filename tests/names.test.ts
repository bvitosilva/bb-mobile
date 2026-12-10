import { describe, expect, it } from 'vitest';
import { defaultPlayerName } from '../src/core/names';
import { Rng } from '../src/core/rng';

describe('defaultPlayerName', () => {
  it('looks like Penantang-1234 (4 digits, GDD 20)', () => {
    for (let seed = 1; seed < 50; seed++) expect(defaultPlayerName(new Rng(seed))).toMatch(/^Penantang-\d{4}$/);
  });
  it('is deterministic per seed and varies between seeds', () => {
    expect(defaultPlayerName(new Rng(3))).toBe(defaultPlayerName(new Rng(3)));
    const names = new Set(Array.from({ length: 30 }, (_, i) => defaultPlayerName(new Rng(i + 1))));
    expect(names.size).toBeGreaterThan(20);
  });
});

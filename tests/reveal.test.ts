import { describe, expect, it } from 'vitest';
import { REVEAL_MS, revealProgress, revealValue } from '../src/ui/reveal';

describe('score reveal (2-3 s, GDD 14)', () => {
  it('lasts between 2 and 3 seconds', () => {
    expect(REVEAL_MS).toBeGreaterThanOrEqual(2000);
    expect(REVEAL_MS).toBeLessThanOrEqual(3000);
  });
  it('counts up from 0 to the score and holds the final value', () => {
    expect(revealValue(40, 0)).toBe(0);
    expect(revealValue(40, REVEAL_MS)).toBe(40);
    expect(revealValue(40, REVEAL_MS * 3)).toBe(40);
  });
  it('never goes down while counting', () => {
    let last = -1;
    for (let t = 0; t <= REVEAL_MS; t += 50) {
      const v = revealValue(40, t);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
  });
  it('a score of 0 stays 0, and negative time is 0', () => {
    expect(revealValue(0, 1000)).toBe(0);
    expect(revealValue(40, -5)).toBe(0);
  });
  it('progress is clamped to 0..1', () => {
    expect(revealProgress(-10)).toBe(0);
    expect(revealProgress(REVEAL_MS * 2)).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import { MAX_TAPS_PER_SECOND, TapLimiter } from '../src/core/tap-limiter';

/** Offer `perStep` taps every 16 ms step for `seconds`, count how many are accepted. */
function accepted(perStep: number, seconds: number): number {
  const l = new TapLimiter();
  let n = 0;
  for (let i = 0; i < (seconds * 1000) / 16; i++) n += l.take(perStep, 16);
  return n;
}

describe('TapLimiter (anti auto-clicker, GDD 12)', () => {
  it('limits to about 15 taps per second no matter how many are offered', () => {
    expect(MAX_TAPS_PER_SECOND).toBe(15);
    const n = accepted(50, 2); // 50 taps every step is far beyond human
    expect(n).toBeGreaterThanOrEqual(28);
    expect(n).toBeLessThanOrEqual(34);
  });

  it('lets a normal human rate (8 taps/s) through untouched', () => {
    const l = new TapLimiter();
    let offered = 0;
    let got = 0;
    for (let i = 0; i < 500; i++) {
      const tapNow = i % 8 === 0; // one tap every 128 ms = 7.8/s
      if (tapNow) offered++;
      got += l.take(tapNow ? 1 : 0, 16);
    }
    expect(got).toBe(offered);
  });

  it('allows several fingers landing at once (a small burst), but not a flood', () => {
    expect(new TapLimiter().take(3, 16)).toBe(3);
    expect(new TapLimiter().take(30, 16)).toBeLessThanOrEqual(4);
  });

  it('does not bank unlimited credit while idle', () => {
    const l = new TapLimiter();
    for (let i = 0; i < 1000; i++) l.take(0, 16); // 16 s of nothing
    expect(l.take(100, 16)).toBeLessThanOrEqual(4);
  });
});

import { describe, expect, it } from 'vitest';
import { FixedStepper } from '../src/core/stepper';

describe('FixedStepper', () => {
  it('returns whole steps and keeps the remainder', () => {
    const s = new FixedStepper(16);
    expect(s.advance(10)).toBe(0);
    expect(s.advance(10)).toBe(1); // 20ms total, 4ms left
    expect(s.advance(12)).toBe(1); // 16ms total
  });

  it('is independent of how real time is chopped up', () => {
    const a = new FixedStepper(16);
    const b = new FixedStepper(16);
    let na = 0;
    let nb = 0;
    for (let i = 0; i < 100; i++) na += a.advance(7);
    for (let i = 0; i < 70; i++) nb += b.advance(10);
    expect(na).toBe(nb);
  });

  it('caps catch-up steps after a long pause', () => {
    const s = new FixedStepper(16, 5);
    expect(s.advance(10_000)).toBe(5);
    expect(s.advance(0)).toBe(0);
  });

  it('ignores negative time', () => {
    expect(new FixedStepper(16).advance(-50)).toBe(0);
  });
});

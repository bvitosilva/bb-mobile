import { describe, expect, it } from 'vitest';
import { toLaneTap } from '../src/ui/input';

const rect = { left: 100, top: 50, width: 800, height: 400 };

describe('toLaneTap', () => {
  it('maps a touch in the left half to lane 0, normalised inside the lane', () => {
    expect(toLaneTap(100 + 200, 50 + 100, rect)).toEqual({ lane: 0, x: 0.5, y: 0.25 });
  });
  it('maps the right half to lane 1', () => {
    expect(toLaneTap(100 + 600, 50 + 300, rect)).toEqual({ lane: 1, x: 0.5, y: 0.75 });
  });
  it('clamps touches outside the canvas', () => {
    const t = toLaneTap(0, 0, rect);
    expect(t).toEqual({ lane: 0, x: 0, y: 0 });
  });
  it('the exact middle belongs to lane 1', () => {
    expect(toLaneTap(500, 100, rect).lane).toBe(1);
  });
});

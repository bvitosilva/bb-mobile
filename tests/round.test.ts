import { describe, expect, it } from 'vitest';
import { ladder } from '../src/core/games/ladder';
import { mash } from '../src/core/games/mash';
import { INTRO_MS, Round, STEP_MS } from '../src/core/round';
import type { Opponent, TapInput } from '../src/core/types';

const tap = (lane: 0 | 1, x = 0.5): TapInput => ({ lane, x, y: 0.5 });
const stepFor = (r: Round, ms: number, taps: (i: number) => TapInput[] = () => []) => {
  for (let i = 0; i < Math.ceil(ms / STEP_MS); i++) r.step(taps(i));
};

describe('Round', () => {
  it('shows the flash card for 3 s, then plays', () => {
    const r = new Round(mash.create(1), { durationMs: mash.durationMs });
    expect(r.phase).toBe('intro');
    expect(r.introLeftMs).toBe(INTRO_MS);
    stepFor(r, INTRO_MS + STEP_MS);
    expect(r.phase).toBe('play');
    expect(r.introLeftMs).toBe(0);
  });

  it('ignores taps during the intro', () => {
    const r = new Round(mash.create(1), { durationMs: mash.durationMs });
    stepFor(r, 2000, () => [tap(0)]);
    stepFor(r, 1200); // finish intro without taps
    expect(r.scores).toEqual([0, 0]);
  });

  it('local taps count for the local lane only', () => {
    const r = new Round(mash.create(1), { durationMs: mash.durationMs, localLane: 1 });
    stepFor(r, INTRO_MS + STEP_MS);
    r.step([tap(0), tap(1), tap(1)]); // lane 0 taps are not ours, so they are dropped
    expect(r.scores).toEqual([0, 2]);
  });

  it('the opponent adapter supplies the other lane', () => {
    const opp: Opponent = { act: () => [tap(1, 0.9)] };
    const r = new Round(ladder.create(1), { durationMs: ladder.durationMs, opponent: opp });
    stepFor(r, INTRO_MS + STEP_MS);
    r.step([]);
    expect(r.scores[1]).toBe(1);
  });

  it('ends after durationMs of play and reports done', () => {
    const r = new Round(mash.create(1), { durationMs: mash.durationMs });
    stepFor(r, INTRO_MS + mash.durationMs + 100);
    expect(r.phase).toBe('done');
  });

  it('timeLeftMs counts down while playing', () => {
    const r = new Round(mash.create(1), { durationMs: mash.durationMs });
    stepFor(r, INTRO_MS + 1000);
    expect(r.timeLeftMs).toBeLessThan(4200);
    expect(r.timeLeftMs).toBeGreaterThan(3800);
  });

  it('drops local taps beyond the humanly possible rate (auto-clicker guard)', () => {
    const r = new Round(mash.create(1), { durationMs: mash.durationMs });
    stepFor(r, INTRO_MS + STEP_MS);
    for (let i = 0; i < 62; i++) r.step(Array.from({ length: 50 }, () => tap(0))); // about 1 s of 50 taps per step
    expect(r.scores[0]).toBeGreaterThan(10);
    expect(r.scores[0]).toBeLessThanOrEqual(20); // 15/s plus a small burst
  });

  it('does not limit the opponent adapter', () => {
    const opp: Opponent = { act: () => Array.from({ length: 5 }, () => tap(1)) };
    const r = new Round(mash.create(1), { durationMs: mash.durationMs, opponent: opp });
    stepFor(r, INTRO_MS); // the last intro step switches to play
    expect(r.phase).toBe('play');
    r.step([]);
    expect(r.scores[1]).toBe(5);
  });
});

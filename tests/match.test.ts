import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/core/games';
import { balloon } from '../src/core/games/balloon';
import { ladder } from '../src/core/games/ladder';
import { INTRO_MS, Match, STEP_MS } from '../src/core/match';
import type { TapInput } from '../src/core/types';

const L: TapInput = { lane: 0, x: 0.1, y: 0.5 };
const R: TapInput = { lane: 0, x: 0.9, y: 0.5 };
const run = (m: Match, ms: number, taps: (i: number) => TapInput[] = () => []) => {
  for (let i = 0; i < Math.ceil(ms / STEP_MS); i++) m.step(taps(i));
};

describe('match', () => {
  it('starts with a 3 second flash-card intro', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy' });
    expect(INTRO_MS).toBe(3000);
    expect(m.phase).toBe('intro');
    run(m, 2900);
    expect(m.phase).toBe('intro');
    run(m, 200);
    expect(m.phase).toBe('play');
  });

  it('ignores taps during the intro', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy' });
    run(m, 1000, (i) => [i % 2 ? L : R]);
    run(m, 2100); // into play
    expect(m.scores[0]).toBe(0);
  });

  it('the human in lane 0 beats an easy CPU by tapping fast', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy' });
    run(m, INTRO_MS + 100);
    run(m, ladder.durationMs + 100, (i) => [i % 2 ? L : R, i % 2 ? R : L]);
    expect(m.phase).toBe('result');
    expect(m.result?.winner).toBe(0);
  });

  it('a human who does nothing loses to the CPU', () => {
    const m = new Match(balloon, { seed: 2, difficulty: 'hard' });
    run(m, INTRO_MS + balloon.durationMs + 500);
    expect(m.phase).toBe('result');
    expect(m.result?.winner).toBe(1);
  });

  it('a tie shows the tie-breaker flash card, then a 5 second mash', () => {
    // ladder with nobody tapping: 0-0 tie. cpu:false keeps lane 1 idle too.
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', cpu: false });
    run(m, INTRO_MS + ladder.durationMs + 100);
    expect(m.phase).toBe('tiebreak-intro');
    while (m.phase === 'tiebreak-intro') m.step([L, L]); // taps during the card are ignored
    expect(m.phase).toBe('tiebreak');
    expect(m.tiebreakScores).toEqual([0, 0]);
    run(m, 5100, () => [L, L]); // human mashes, lane 1 has no cpu so 0
    expect(m.phase).toBe('result');
    expect(m.result?.winner).toBe(0);
    expect(m.result?.tiebreak).toBe(true);
  });

  it('a tie after the tie-breaker is a draw', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', cpu: false });
    run(m, INTRO_MS + ladder.durationMs + 100);
    run(m, 3200 + 5100);
    expect(m.result?.winner).toBe('draw');
  });

  it('introLeftMs also counts down on the tie-breaker card', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', cpu: false });
    run(m, INTRO_MS + ladder.durationMs + 100);
    expect(m.phase).toBe('tiebreak-intro');
    expect(m.introLeftMs).toBeGreaterThan(2800);
  });

  it('the same seed and inputs give the same result', () => {
    const play = () => {
      const m = new Match(GAMES[0]!, { seed: 7, difficulty: 'normal' });
      run(m, 30_000, (i) => (i % 3 === 0 ? [L] : []));
      return JSON.stringify(m.result);
    };
    expect(play()).toBe(play());
  });

  it('timeLeftMs counts down during play', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy' });
    run(m, INTRO_MS + 1000);
    expect(m.timeLeftMs).toBeLessThan(ladder.durationMs);
    expect(m.timeLeftMs).toBeGreaterThan(ladder.durationMs - 1500);
  });

  it('introLeftMs counts down from 3000 to 0', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy' });
    expect(m.introLeftMs).toBe(3000);
    run(m, 1000);
    expect(m.introLeftMs).toBeLessThan(2100);
    expect(m.introLeftMs).toBeGreaterThan(1900);
    run(m, 3000);
    expect(m.introLeftMs).toBe(0);
  });
});

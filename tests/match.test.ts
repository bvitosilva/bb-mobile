import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/core/games';
import { balloon } from '../src/core/games/balloon';
import { ladder } from '../src/core/games/ladder';
import { INTRO_MS, Match, STEP_MS } from '../src/core/match';
import type { TapInput } from '../src/core/types';
import type { Verdict, VerdictResult } from '../src/core/verdict';

const L: TapInput = { lane: 0, x: 0.1, y: 0.5 };
const R: TapInput = { lane: 0, x: 0.9, y: 0.5 };
const none = () => null;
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
    run(m, ladder.durationMs + 100, (i) => (i % 8 === 0 ? [(i / 8) % 2 ? L : R] : [])); // alternating, about 8 taps per second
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
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', opponents: none });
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
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', opponents: none });
    run(m, INTRO_MS + ladder.durationMs + 100);
    run(m, 3200 + 5100);
    expect(m.result?.winner).toBe('draw');
  });

  it('introLeftMs also counts down on the tie-breaker card', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', opponents: none });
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

  it('localLane 1 lets the guest tap their own (right) lane', () => {
    const m = new Match(balloon, { seed: 1, difficulty: 'easy', opponents: none, localLane: 1 });
    run(m, INTRO_MS + 100);
    run(m, 1000, () => [{ lane: 1, x: 0.5, y: 0.5 }, { lane: 0, x: 0.5, y: 0.5 }]);
    expect(m.scores[1]).toBeGreaterThan(0);
    expect(m.scores[0]).toBe(0);
  });

  it('a custom opponent plays the other lane', () => {
    const opp = { act: () => [{ lane: 1 as const, x: 0.9, y: 0.5 }, { lane: 1 as const, x: 0.1, y: 0.5 }] };
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', opponents: () => opp });
    run(m, INTRO_MS + 100);
    run(m, 200);
    expect(m.scores[1]).toBeGreaterThan(0);
  });

  it('with an async verdict the match waits, then takes the verdict even if local scores say otherwise', () => {
    let answer: VerdictResult | null = null;
    const verdict: Verdict = { decide: () => answer };
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', opponents: none, verdict });
    run(m, INTRO_MS + ladder.durationMs + 200, (i) => [i % 2 ? L : R]); // locally we are ahead 0
    expect(m.phase).toBe('waiting');
    run(m, 500);
    expect(m.phase).toBe('waiting');
    answer = { kind: 'winner', winner: 1, scores: [1, 9] };
    run(m, 100);
    expect(m.phase).toBe('result');
    expect(m.result?.winner).toBe(1);
    expect(m.result?.scores).toEqual([1, 9]);
  });

  it('a verdict can ask for the tie-breaker and then end in a draw', () => {
    const seen: string[] = [];
    const verdict: Verdict = {
      decide: (stage) => {
        seen.push(stage);
        return stage === 'main' ? { kind: 'tiebreak' } : { kind: 'draw', scores: [3, 3] };
      },
    };
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', opponents: none, verdict });
    run(m, INTRO_MS + ladder.durationMs + 100);
    run(m, 3200 + 5200);
    expect(seen).toEqual(['main', 'tiebreak']);
    expect(m.result?.winner).toBe('draw');
    expect(m.result?.tiebreak).toBe(true);
  });

  it('asks for a fresh opponent for each stage, so a remote adapter is never reused', () => {
    const asked: string[] = [];
    const opponents = (def: { id: string }, stage: string) => {
      asked.push(`${stage}:${def.id}`);
      return null;
    };
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', opponents });
    expect(asked).toEqual(['main:ladder']);
    run(m, INTRO_MS + ladder.durationMs + 100); // 0-0 tie
    expect(asked).toEqual(['main:ladder', 'tiebreak:mash']);
  });

  it('activeDef is the played game, and the tie-breaker game during the tie-breaker', () => {
    const m = new Match(ladder, { seed: 1, difficulty: 'easy', opponents: none });
    expect(m.activeDef.id).toBe('ladder');
    run(m, INTRO_MS + ladder.durationMs + 100);
    expect(m.phase).toBe('tiebreak-intro');
    expect(m.activeDef.id).toBe('mash');
  });
});

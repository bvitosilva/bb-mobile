import { describe, expect, it } from 'vitest';
import { balloon } from '../src/core/games/balloon';
import { INTRO_MS, Match, STEP_MS } from '../src/core/match';
import type { TapInput } from '../src/core/types';
import type { Verdict } from '../src/core/verdict';
import { RemoteOpponent, ServerVerdict } from '../src/net/online';

const run = (m: Match, ms: number) => {
  for (let i = 0; i < Math.ceil(ms / STEP_MS); i++) m.step([]);
};

describe('Match hooks for online play', () => {
  it('passes when the local phone finished and whether it hit the cap to the verdict', () => {
    const seen: { stage: string; atMs: number; capped: boolean }[] = [];
    const verdict: Verdict = {
      decide(stage, _s, info) {
        seen.push({ stage, ...info });
        return null;
      },
    };
    const m = new Match(balloon, { seed: 1, difficulty: 'easy', opponents: () => null, verdict });
    run(m, INTRO_MS + balloon.durationMs + 100);
    expect(m.phase).toBe('waiting');
    expect(seen[0]).toMatchObject({ stage: 'main', capped: false });
    expect(seen[0]!.atMs).toBeGreaterThanOrEqual(balloon.durationMs - STEP_MS);
  });

  it('endRound() finishes the round now, using the current score', () => {
    const verdict: Verdict = { decide: () => null };
    const m = new Match(balloon, { seed: 1, difficulty: 'easy', opponents: () => null, verdict });
    run(m, INTRO_MS + 2000);
    expect(m.phase).toBe('play');
    m.endRound();
    m.step([]);
    expect(m.phase).toBe('waiting');
  });

  it('endRound() during the flash card does nothing', () => {
    const m = new Match(balloon, { seed: 1, difficulty: 'easy', opponents: () => null });
    m.endRound();
    expect(m.phase).toBe('intro');
  });
});

describe('RemoteOpponent', () => {
  const game = (elapsedMs: number) => ({ elapsedMs }) as never;

  it('releases a relayed tap once the local round clock reaches its time', () => {
    const o = new RemoteOpponent(1);
    o.push({ x: 0.2, y: 0.3, ms: 100 });
    expect(o.act(game(50), STEP_MS)).toEqual([]);
    expect(o.act(game(100), STEP_MS)).toEqual<TapInput[]>([{ lane: 1, x: 0.2, y: 0.3 }]);
    expect(o.act(game(200), STEP_MS)).toEqual([]);
  });

  it('plays late arrivals at once and keeps order', () => {
    const o = new RemoteOpponent(0);
    o.push({ x: 0.1, y: 0.1, ms: 10 });
    o.push({ x: 0.2, y: 0.2, ms: 20 });
    expect(o.act(game(500), STEP_MS).map((t) => t.x)).toEqual([0.1, 0.2]);
  });
});

describe('ServerVerdict', () => {
  const reports: unknown[] = [];
  const make = () => {
    reports.length = 0;
    return new ServerVerdict((r) => reports.push(r));
  };

  it('reports the local score once, then waits for the server', () => {
    const v = make();
    expect(v.decide('main', [3, 1], { atMs: 8000, capped: false })).toBeNull();
    expect(v.decide('main', [3, 1], { atMs: 8000, capped: false })).toBeNull();
    expect(reports).toEqual([{ stage: 'main', score: 3, atMs: 8000, capped: false }]);
  });

  it('reports the local lane score, not lane 0 always', () => {
    const reportsB: unknown[] = [];
    const v = new ServerVerdict((r) => reportsB.push(r), 1);
    v.decide('main', [3, 9], { atMs: 100, capped: true });
    expect(reportsB).toEqual([{ stage: 'main', score: 9, atMs: 100, capped: true }]);
  });

  it('turns a server result into a winner with the server scores', () => {
    const v = make();
    v.decide('main', [3, 1], { atMs: 1, capped: false });
    v.onResult({ t: 'result', winner: 1, scores: [3, 5], tiebreak: false });
    expect(v.decide('main', [3, 1], { atMs: 1, capped: false })).toEqual({ kind: 'winner', winner: 1, scores: [3, 5] });
  });

  it('turns a draw into a draw', () => {
    const v = make();
    v.onResult({ t: 'result', winner: 'draw', scores: [4, 4], tiebreak: true });
    expect(v.decide('tiebreak', [4, 4], { atMs: 1, capped: false })).toEqual({ kind: 'draw', scores: [4, 4] });
  });

  it('a server tie-breaker stage becomes a tiebreak verdict, then waits again for the tiebreak result', () => {
    const v = make();
    v.decide('main', [2, 2], { atMs: 9, capped: false });
    v.onTiebreak();
    expect(v.decide('main', [2, 2], { atMs: 9, capped: false })).toEqual({ kind: 'tiebreak' });
    expect(v.decide('tiebreak', [30, 20], { atMs: 5000, capped: false })).toBeNull();
    expect(reports.at(-1)).toEqual({ stage: 'tiebreak', score: 30, atMs: 5000, capped: false });
  });
});

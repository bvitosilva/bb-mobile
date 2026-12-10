import type { Lane } from './types';

export type Stage = 'main' | 'tiebreak';

/** What decides a round. `scores` is the authority's final main-stage score when it has one. */
export type VerdictResult =
  | { kind: 'winner'; winner: Lane; scores?: readonly [number, number] }
  | { kind: 'draw'; scores?: readonly [number, number] }
  | { kind: 'tiebreak' };

/**
 * Who decides the outcome. Locally the scores are compared; online the server answers.
 * Returns null while the answer is still pending.
 */
export interface Verdict {
  decide(stage: Stage, scores: readonly [number, number]): VerdictResult | null;
}

export const localVerdict: Verdict = {
  decide(stage, [a, b]) {
    if (a !== b) return { kind: 'winner', winner: a > b ? 0 : 1 };
    return stage === 'main' ? { kind: 'tiebreak' } : { kind: 'draw' };
  },
};

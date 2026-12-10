import { describe, expect, it } from 'vitest';
import { localVerdict } from '../src/core/verdict';

const info = { atMs: 0, capped: false };

describe('localVerdict', () => {
  it('higher score wins the main round', () => {
    expect(localVerdict.decide('main', [3, 1], info)).toEqual({ kind: 'winner', winner: 0 });
    expect(localVerdict.decide('main', [1, 3], info)).toEqual({ kind: 'winner', winner: 1 });
  });
  it('a tied main round asks for the tie-breaker', () => {
    expect(localVerdict.decide('main', [2, 2], info)).toEqual({ kind: 'tiebreak' });
  });
  it('a tied tie-breaker is a draw, otherwise the higher score wins', () => {
    expect(localVerdict.decide('tiebreak', [5, 5], info)).toEqual({ kind: 'draw' });
    expect(localVerdict.decide('tiebreak', [6, 5], info)).toEqual({ kind: 'winner', winner: 0 });
  });
});

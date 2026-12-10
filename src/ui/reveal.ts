/** How long the score reveal lasts: scores count up side by side, then hold (GDD 14: 2-3 s). */
export const REVEAL_MS = 2500;

export const revealProgress = (elapsedMs: number): number => Math.min(1, Math.max(0, elapsedMs / REVEAL_MS));

/** The number shown while counting up: fast at first, slowing into the final value. */
export function revealValue(score: number, elapsedMs: number): number {
  const p = revealProgress(elapsedMs);
  return Math.round(score * (1 - (1 - p) ** 3));
}

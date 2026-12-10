import type { Rng } from './rng';

/** Default display name until players can type their own, e.g. "Penantang-5780" (GDD 20). */
export const defaultPlayerName = (rng: Rng): string => `Penantang-${rng.int(1000, 9999)}`;

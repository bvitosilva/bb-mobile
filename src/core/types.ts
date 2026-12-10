import type { BalloonView } from './games/balloon';
import type { ClockView } from './games/clock';
import type { LadderView } from './games/ladder';
import type { MashView } from './games/mash';
import type { OddView } from './games/odd';
import type { TextKey } from './i18n';

export type Lane = 0 | 1;
export type Difficulty = 'easy' | 'normal' | 'hard';

/** A tap inside one player's lane. x and y are normalised to 0..1 within the lane. */
export interface TapInput {
  lane: Lane;
  x: number;
  y: number;
}

export type GameView = BalloonView | LadderView | ClockView | OddView | MashView;

export interface GameInstance {
  readonly scores: readonly [number, number];
  readonly elapsedMs: number;
  readonly finished: boolean;
  /** Advance one fixed step. Same seed + same taps = same result. */
  step(dtMs: number, taps: readonly TapInput[]): void;
  view(): GameView;
}

/** Supplies the taps of the opponent's lane: a CPU brain here, a remote player online. */
export interface Opponent {
  act(game: GameInstance, dtMs: number): TapInput[];
}

export interface MiniGameDef {
  id: string;
    titleKey: TextKey;
  verbKey: TextKey;
  hintKey: TextKey;
  durationMs: number;
  /** Highest score a player can reach. Reaching it ends the round early; the online server rejects anything above it. */
  scoreCap: number;
  create(seed: number): GameInstance;
  /** The CPU opponent for this game (plays lane 1). */
  cpu(difficulty: Difficulty, seed: number): Opponent;
}

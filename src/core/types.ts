import type { TextKey } from './i18n';

export type Lane = 0 | 1;
export type Difficulty = 'easy' | 'normal' | 'hard';

/** A tap inside one player's lane. x and y are normalised to 0..1 within the lane. */
export interface TapInput {
  lane: Lane;
  x: number;
  y: number;
}

export interface BalloonView {
  kind: 'balloon';
  lanes: [{ inflate: number; pops: number }, { inflate: number; pops: number }];
}
export interface LadderView {
  kind: 'ladder';
  lanes: [{ rungs: number; lastSide: 'left' | 'right' | null }, { rungs: number; lastSide: 'left' | 'right' | null }];
}
export interface ClockLane {
  angle: number; // degrees, 0 = target (12 o'clock)
  locked: boolean;
  lastScore: number | null;
}
export interface ClockView {
  kind: 'clock';
  round: number;
  rounds: number;
  periodMs: number;
  roundElapsedMs: number;
  /** Time until the hand next reaches the target. */
  msToTarget: number;
  lanes: [ClockLane, ClockLane];
}
export interface OddLane {
  cols: number;
  rows: number;
  cells: number[]; // colour index per cell
  score: number;
  lockedOut: boolean;
  puzzle: number;
}
export interface OddView {
  kind: 'odd';
  lanes: [OddLane, OddLane];
}
export interface MashView {
  kind: 'mash';
  lanes: [{ taps: number }, { taps: number }];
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

/** Plays lane 1 (the CPU). */
export interface CpuBrain {
  act(game: GameInstance, dtMs: number): TapInput[];
}

export interface MiniGameDef {
  id: string;
    titleKey: TextKey;
  verbKey: TextKey;
  hintKey: TextKey;
  durationMs: number;
  create(seed: number): GameInstance;
}

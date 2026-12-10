import { createCpuBrain } from './cpu';
import { mash } from './games/mash';
import type { CpuBrain, Difficulty, GameInstance, GameView, MiniGameDef, TapInput } from './types';

export const STEP_MS = 16;
export const INTRO_MS = 3000;

export type Phase = 'intro' | 'play' | 'tiebreak-intro' | 'tiebreak' | 'result';

export interface MatchResult {
  winner: 0 | 1 | 'draw';
  scores: readonly [number, number];
  tiebreak: boolean;
}

export interface MatchOptions {
  seed: number;
  difficulty: Difficulty;
  /** false = nobody plays lane 1 (tests, or a remote player later). Default true. */
  cpu?: boolean;
}

/** One round: flash-card intro, play, optional 5s tie-breaker, result. Advance with step(). */
export class Match {
  phase: Phase = 'intro';
  result: MatchResult | null = null;
  private introElapsed = 0;
  private readonly game: GameInstance;
  private tie: GameInstance | null = null;
  private readonly brain: CpuBrain | null;
  private readonly tieBrain: CpuBrain | null;

  constructor(
    readonly def: MiniGameDef,
    opts: MatchOptions,
  ) {
    this.game = def.create(opts.seed);
    const cpu = opts.cpu ?? true;
    this.brain = cpu ? createCpuBrain(def.id, opts.difficulty, opts.seed) : null;
    this.tieBrain = cpu ? createCpuBrain(mash.id, opts.difficulty, opts.seed + 1) : null;
  }

  get introLeftMs(): number {
    return Math.max(0, INTRO_MS - this.introElapsed);
  }
  /** Scores of the main mini-game. */
  get scores(): readonly [number, number] {
    return this.game.scores;
  }
  get tiebreakScores(): readonly [number, number] | null {
    return this.tie?.scores ?? null;
  }
  get timeLeftMs(): number {
    const g = this.phase === 'tiebreak' && this.tie ? this.tie : this.game;
    const total = this.phase === 'tiebreak' ? mash.durationMs : this.def.durationMs;
    return Math.max(0, total - g.elapsedMs);
  }
  /** View of whichever mini-game is currently being played. */
  view(): GameView {
    return (this.phase === 'tiebreak' && this.tie ? this.tie : this.game).view();
  }

  /** Advance one fixed step with this step's human taps. */
  step(humanTaps: readonly TapInput[]): void {
    switch (this.phase) {
      case 'intro':
        this.introElapsed += STEP_MS;
        if (this.introElapsed >= INTRO_MS) this.phase = 'play';
        return;
      case 'play':
        this.advance(this.game, this.brain, humanTaps);
        if (this.game.finished) this.endMain();
        return;
      case 'tiebreak-intro':
        this.introElapsed += STEP_MS;
        if (this.introElapsed >= INTRO_MS) this.phase = 'tiebreak';
        return;
      case 'tiebreak':
        if (this.tie) this.advance(this.tie, this.tieBrain, humanTaps);
        if (this.tie?.finished) this.endTiebreak(this.tie);
        return;
      case 'result':
        return;
    }
  }

  private advance(g: GameInstance, brain: CpuBrain | null, human: readonly TapInput[]): void {
    const taps = [...human.filter((t) => t.lane === 0), ...(brain ? brain.act(g, STEP_MS) : [])];
    g.step(STEP_MS, taps);
  }

  private endMain(): void {
    const [a, b] = this.game.scores;
    if (a === b) {
      this.tie = mash.create(0);
      this.introElapsed = 0;
      this.phase = 'tiebreak-intro';
    } else this.finish(a > b ? 0 : 1, false, this.game.scores);
  }

  private endTiebreak(t: GameInstance): void {
    const [a, b] = t.scores;
    this.finish(a === b ? 'draw' : a > b ? 0 : 1, true, this.game.scores);
  }

  private finish(winner: 0 | 1 | 'draw', tiebreak: boolean, scores: readonly [number, number]): void {
    this.result = { winner, scores: [scores[0], scores[1]], tiebreak };
    this.phase = 'result';
  }
}

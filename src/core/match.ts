import { mash } from './games/mash';
import { INTRO_MS, Round, STEP_MS } from './round';
import type { Difficulty, GameView, Lane, MiniGameDef, Opponent, TapInput } from './types';
import { localVerdict, type Stage, type Verdict } from './verdict';

export { INTRO_MS, STEP_MS };

export type Phase = 'intro' | 'play' | 'waiting' | 'tiebreak-intro' | 'tiebreak' | 'result';

export interface MatchResult {
  winner: Lane | 'draw';
  scores: readonly [number, number];
  tiebreak: boolean;
}

/** Who plays the other lane in a stage. Called once per stage, so an adapter is never reused. */
export type OpponentFactory = (def: MiniGameDef, stage: Stage) => Opponent | null;

/** The game's own CPU brain at the chosen difficulty. */
export const cpuOpponents =
  (difficulty: Difficulty, seed: number): OpponentFactory =>
  (def, stage) =>
    def.cpu(difficulty, seed + (stage === 'main' ? 0 : 1));

export interface MatchOptions {
  seed: number;
  difficulty: Difficulty;
  /** Which lane this device plays. Default 0. */
  localLane?: Lane;
  /** Default: the CPU. Online: a remote player's adapter. `() => null` leaves the other lane idle. */
  opponents?: OpponentFactory;
  /** Who decides the outcome. Default: compare scores here. Online: the server. */
  verdict?: Verdict;
}

/** A whole match: the main round, an optional tie-breaker round, then the result. */
export class Match {
  result: MatchResult | null = null;
  private round: Round;
  private stage: Stage = 'main';
  private waiting = false;
  private mainRound: Round;
  readonly localLane: Lane;
  private readonly opponents: OpponentFactory;
  private readonly verdict: Verdict;

  constructor(
    readonly def: MiniGameDef,
    opts: MatchOptions,
  ) {
    this.localLane = opts.localLane ?? 0;
    this.opponents = opts.opponents ?? cpuOpponents(opts.difficulty, opts.seed);
    this.verdict = opts.verdict ?? localVerdict;
    this.round = this.mainRound = this.newRound(def, 'main', def.create(opts.seed));
  }

  private newRound(def: MiniGameDef, stage: Stage, game: ReturnType<MiniGameDef['create']>): Round {
    return new Round(game, { durationMs: def.durationMs, localLane: this.localLane, opponent: this.opponents(def, stage) });
  }

  get phase(): Phase {
    if (this.result) return 'result';
    if (this.waiting) return 'waiting';
    const intro = this.round.phase === 'intro';
    if (this.stage === 'tiebreak') return intro ? 'tiebreak-intro' : 'tiebreak';
    return intro ? 'intro' : 'play';
  }
  /** The mini-game being played now: the chosen game, or the tie-breaker. */
  get activeDef(): MiniGameDef {
    return this.stage === 'main' ? this.def : mash;
  }
  /** Scores of the main mini-game. */
  get scores(): readonly [number, number] {
    return this.mainRound.scores;
  }
  get tiebreakScores(): readonly [number, number] | null {
    return this.stage === 'tiebreak' ? this.round.scores : null;
  }
  get introLeftMs(): number {
    return this.round.introLeftMs;
  }
  get timeLeftMs(): number {
    return this.round.timeLeftMs;
  }
  /** View of whichever mini-game is currently being played. */
  view(): GameView {
    return this.round.view();
  }

  /** Advance one fixed step with this step's local taps. */
  step(localTaps: readonly TapInput[]): void {
    if (this.result) return;
    if (!this.waiting) {
      this.round.step(localTaps);
      if (this.round.phase !== 'done') return;
      this.waiting = true;
    }
    this.askVerdict();
  }

  /** End the current round now with the scores as they are (online: the other phone hit the cap). */
  endRound(): void {
    this.round.endNow();
  }

  private askVerdict(): void {
    const def = this.activeDef;
    const info = {
      atMs: def.durationMs - this.round.timeLeftMs,
      capped: this.round.scores[this.localLane] >= def.scoreCap,
    };
    const r = this.verdict.decide(this.stage, this.round.scores, info);
    if (!r) return;
    this.waiting = false;
    if (r.kind === 'tiebreak') {
      this.stage = 'tiebreak';
      this.round = this.newRound(mash, 'tiebreak', mash.create(0));
      return;
    }
    this.result = {
      winner: r.kind === 'draw' ? 'draw' : r.winner,
      scores: r.scores ?? this.mainRound.scores,
      tiebreak: this.stage === 'tiebreak',
    };
  }
}

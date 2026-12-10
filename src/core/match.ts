import { mash } from './games/mash';
import { INTRO_MS, Round, STEP_MS } from './round';
import type { Difficulty, GameView, Lane, MiniGameDef, Opponent, TapInput } from './types';
import { localVerdict, type Verdict } from './verdict';

export { INTRO_MS, STEP_MS };

export type Phase = 'intro' | 'play' | 'waiting' | 'tiebreak-intro' | 'tiebreak' | 'result';

export interface MatchResult {
  winner: Lane | 'draw';
  scores: readonly [number, number];
  tiebreak: boolean;
}

export interface MatchOptions {
  seed: number;
  difficulty: Difficulty;
  /** Which lane this device plays. Default 0. */
  localLane?: Lane;
  /**
   * Who plays the other lane. Leave out for the game's CPU; pass null for nobody
   * (tests), or a remote player's adapter online. The tie-breaker uses a CPU when none is given.
   */
  opponent?: Opponent | null;
  /** Who decides the outcome. Default: compare scores here. Online: the server. */
  verdict?: Verdict;
}

/** A whole match: the main round, an optional tie-breaker round, then the result. */
export class Match {
  result: MatchResult | null = null;
  private readonly main: Round;
  private tie: Round | null = null;
  private waitingOn: 'main' | 'tiebreak' | null = null;
  private readonly verdict: Verdict;
  private readonly tieOpponent: Opponent | null;
  private readonly localLane: Lane;

  constructor(
    readonly def: MiniGameDef,
    opts: MatchOptions,
  ) {
    const cpu = opts.opponent === undefined;
    this.localLane = opts.localLane ?? 0;
    this.verdict = opts.verdict ?? localVerdict;
    this.main = new Round(def.create(opts.seed), {
      durationMs: def.durationMs,
      localLane: this.localLane,
      opponent: cpu ? def.cpu(opts.difficulty, opts.seed) : opts.opponent,
    });
    this.tieOpponent = cpu ? mash.cpu(opts.difficulty, opts.seed + 1) : (opts.opponent ?? null);
  }

  get phase(): Phase {
    if (this.result) return 'result';
    if (this.waitingOn) return 'waiting';
    if (this.tie) return this.tie.phase === 'intro' ? 'tiebreak-intro' : 'tiebreak';
    return this.main.phase === 'intro' ? 'intro' : 'play';
  }
  /** Scores of the main mini-game. */
  get scores(): readonly [number, number] {
    return this.main.scores;
  }
  get tiebreakScores(): readonly [number, number] | null {
    return this.tie?.scores ?? null;
  }
  get introLeftMs(): number {
    return (this.tie ?? this.main).introLeftMs;
  }
  get timeLeftMs(): number {
    return (this.tie ?? this.main).timeLeftMs;
  }
  /** View of whichever mini-game is currently being played. */
  view(): GameView {
    return (this.tie ?? this.main).view();
  }

  /** Advance one fixed step with this step's local taps. */
  step(localTaps: readonly TapInput[]): void {
    if (this.result) return;
    if (this.waitingOn) return this.askVerdict();
    const round = this.tie ?? this.main;
    round.step(localTaps);
    if (round.phase === 'done') {
      this.waitingOn = this.tie ? 'tiebreak' : 'main';
      this.askVerdict();
    }
  }

  private askVerdict(): void {
    const stage = this.waitingOn;
    if (!stage) return;
    const scores = (stage === 'main' ? this.main : this.tie!).scores;
    const r = this.verdict.decide(stage, scores);
    if (!r) return;
    this.waitingOn = null;
    if (r.kind === 'tiebreak') {
      this.tie = new Round(mash.create(0), { durationMs: mash.durationMs, localLane: this.localLane, opponent: this.tieOpponent });
      return;
    }
    this.result = { winner: r.kind === 'draw' ? 'draw' : r.winner, scores: r.scores ?? this.main.scores, tiebreak: stage === 'tiebreak' };
  }
}

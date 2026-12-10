import type { GameInstance, Lane, Opponent, TapInput } from '../core/types';
import type { RoundInfo, Stage, Verdict, VerdictResult } from '../core/verdict';
import type { ServerMsg } from './protocol';

interface RemoteTap {
  x: number;
  y: number;
  ms: number;
}

/** The other player's taps, relayed by the server. Each plays when our round clock reaches its time. */
export class RemoteOpponent implements Opponent {
  private queue: RemoteTap[] = [];

  constructor(private readonly lane: Lane) {}

  push(tap: RemoteTap): void {
    this.queue.push(tap);
  }

  act(game: GameInstance, _dtMs?: number): TapInput[] {
    const due = this.queue.filter((t) => t.ms <= game.elapsedMs);
    this.queue = this.queue.filter((t) => t.ms > game.elapsedMs);
    return due.map((t) => ({ lane: this.lane, x: t.x, y: t.y }));
  }
}

export interface ScoreReport {
  stage: Stage;
  score: number;
  atMs: number;
  capped: boolean;
}

/** The server decides. We report our score once per stage, then wait for its answer. */
export class ServerVerdict implements Verdict {
  private reported = new Set<Stage>();
  private answer: VerdictResult | null = null;

  constructor(
    private readonly report: (r: ScoreReport) => void,
    private readonly localLane: Lane = 0,
  ) {}

  decide(stage: Stage, scores: readonly [number, number], info: RoundInfo): VerdictResult | null {
    if (!this.reported.has(stage)) {
      this.reported.add(stage);
      this.report({ stage, score: scores[this.localLane], atMs: info.atMs, capped: info.capped });
    }
    const a = this.answer;
    this.answer = null;
    return a;
  }

  onResult(msg: Extract<ServerMsg, { t: 'result' }>): void {
    this.answer = msg.winner === 'draw' ? { kind: 'draw', scores: msg.scores } : { kind: 'winner', winner: msg.winner, scores: msg.scores };
  }

  /** The server started a tie-breaker stage instead of sending a result. */
  onTiebreak(): void {
    this.answer = { kind: 'tiebreak' };
  }
}

import { describe, expect, it } from 'vitest';
import { clock, lapMs } from '../src/core/games/clock';
import type { ClockView } from '../src/core/games/clock';
import type { GameInstance, TapInput } from '../src/core/types';

const tap = (lane: 0 | 1): TapInput => ({ lane, x: 0.5, y: 0.5 });
const view = (g: GameInstance) => g.view() as ClockView;

/** Step with no taps until the current round has run `ms` ms (to the nearest 16 ms step). */
function runTo(g: GameInstance, ms: number) {
  while (view(g).roundElapsedMs < ms) g.step(16, []);
}
/** Finish the current round and its short result pause, so the next round has started. */
function toNextRound(g: GameInstance) {
  const r = view(g).round;
  let guard = 0;
  while (!g.finished && view(g).round === r && guard++ < 1000) g.step(16, []);
}

describe('clock stopper (Hyper Bishi Bashi style, hour laps)', () => {
  it('starts at 00:00 with the target at 01:00, hands at the top for both lanes', () => {
    const v = view(clock.create(1));
    expect(v.round).toBe(0);
    expect(v.targetHour).toBe(1);
    expect(v.roundElapsedMs).toBe(0);
    expect(v.lanes[0].angle).toBe(0);
    expect(v.lanes[1].angle).toBe(0);
  });

  it('every lap is faster than the last, down to a floor of 450 ms', () => {
    for (let r = 1; r < 30; r++) expect(lapMs(r)).toBeLessThanOrEqual(lapMs(r - 1));
    expect(lapMs(0)).toBeGreaterThan(2000);
    expect(lapMs(1)).toBeLessThan(lapMs(0));
    expect(lapMs(40)).toBe(450);
  });

  it('whoever stops closer to the next hour wins the point (01:59 beats 01:51)', () => {
    const g = clock.create(1);
    const lap = view(g).lapMs;
    runTo(g, lap * (51 / 60));
    g.step(16, [tap(1)]); // B stops at about :51
    runTo(g, lap * (59 / 60));
    g.step(16, [tap(0)]); // A stops at about :59
    toNextRound(g);
    expect(g.scores).toEqual([1, 0]);
  });

  it('stopping the instant the round starts loses to a late stop (no free points)', () => {
    const g = clock.create(1);
    g.step(16, [tap(0)]);
    runTo(g, view(g).lapMs * 0.9);
    g.step(16, [tap(1)]);
    toNextRound(g);
    expect(g.scores).toEqual([0, 1]);
  });

  it('a lane that never stops loses the round to one that did', () => {
    const g = clock.create(1);
    runTo(g, view(g).lapMs * 0.5);
    g.step(16, [tap(1)]);
    toNextRound(g);
    expect(g.scores).toEqual([0, 1]);
  });

  it('nobody stopping, or both stopping at the same moment, gives no point', () => {
    const none = clock.create(1);
    toNextRound(none);
    expect(none.scores).toEqual([0, 0]);
    const same = clock.create(1);
    runTo(same, 1000);
    same.step(16, [tap(0), tap(1)]);
    toNextRound(same);
    expect(same.scores).toEqual([0, 0]);
  });

  it('a lane can only stop once per round, and its hand freezes where it stopped', () => {
    const g = clock.create(1);
    runTo(g, 500);
    g.step(16, [tap(0)]);
    const at = view(g).lanes[0].angle;
    runTo(g, 900);
    g.step(16, [tap(0)]);
    expect(view(g).lanes[0].locked).toBe(true);
    expect(view(g).lanes[0].angle).toBeCloseTo(at, 5);
    expect(view(g).lanes[1].locked).toBe(false);
  });

  it('after both stop there is a short pause showing the result, then the next hour starts', () => {
    const g = clock.create(1);
    runTo(g, 800);
    g.step(16, [tap(0), tap(1)]);
    g.step(16, []);
    expect(view(g).showing).toBe(true);
    toNextRound(g);
    const v = view(g);
    expect(v.round).toBe(1);
    expect(v.targetHour).toBe(2);
    expect(v.showing).toBe(false);
    expect(v.roundElapsedMs).toBe(0);
    expect(v.lanes[0].locked).toBe(false);
    expect(v.lanes[0].angle).toBe(0);
  });

  it('msToTarget counts down to 0 at the end of the lap', () => {
    const g = clock.create(1);
    const v0 = view(g);
    expect(v0.msToTarget).toBe(v0.lapMs);
    runTo(g, 1000);
    expect(view(g).msToTarget).toBeCloseTo(v0.lapMs - view(g).roundElapsedMs, 5);
  });

  it('reaching the score cap ends the game early', () => {
    expect(clock.scoreCap).toBe(5);
    const g = clock.create(1);
    let rounds = 0;
    while (!g.finished && rounds++ < 20) {
      runTo(g, view(g).lapMs * 0.97);
      g.step(16, [tap(0)]); // lane 0 always stops late, lane 1 never
      toNextRound(g);
    }
    expect(g.scores).toEqual([5, 0]);
    expect(g.elapsedMs).toBeLessThan(clock.durationMs);
  });

  it('the timer ends the game when nobody reaches the cap', () => {
    const g = clock.create(1);
    let guard = 0;
    while (!g.finished && guard++ < 5000) g.step(16, []);
    expect(g.finished).toBe(true);
    expect(g.elapsedMs).toBeGreaterThanOrEqual(clock.durationMs);
    expect(g.scores).toEqual([0, 0]);
  });

  it('lasts at most 20 s', () => {
    expect(clock.durationMs).toBe(20_000);
  });
});

/** Humanly possible tap rate (GDD 12). Anything faster is an auto-clicker and is dropped. */
export const MAX_TAPS_PER_SECOND = 15;
/** Several fingers can land in the same instant, so allow a small burst. */
const BURST = 3;

/** Token bucket, driven by the fixed simulation step so it behaves the same on every device. */
export class TapLimiter {
  private tokens = BURST;

  /** How many of `offered` taps in this step are accepted. */
  take(offered: number, dtMs: number): number {
    this.tokens = Math.min(BURST, this.tokens + (MAX_TAPS_PER_SECOND * dtMs) / 1000);
    const accepted = Math.min(offered, Math.floor(this.tokens));
    this.tokens -= accepted;
    return accepted;
  }
}

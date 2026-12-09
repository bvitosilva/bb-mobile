/** Turns variable real time into a whole number of fixed simulation steps. */
export class FixedStepper {
  private acc = 0;

  constructor(
    readonly stepMs: number,
    private readonly maxSteps = 10,
  ) {}

  advance(realDtMs: number): number {
    if (realDtMs > 0) this.acc += realDtMs;
    let steps = Math.floor(this.acc / this.stepMs);
    this.acc -= steps * this.stepMs;
    if (steps > this.maxSteps) {
      steps = this.maxSteps;
      this.acc = 0; // drop the backlog instead of spiralling
    }
    return steps;
  }
}

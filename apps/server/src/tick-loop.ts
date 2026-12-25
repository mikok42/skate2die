/** After a longer pause, for example when the computer slept, the loop goes on from now instead of catching up. */
const MAX_LATE_TICKS = 8;

/**
 * Calls `tick` at a steady rate. An interval would round the period to whole milliseconds and drift, so every tick is
 * planned from the time of the one before it.
 */
export class TickLoop {
  readonly #periodMs: number;
  readonly #tick: () => void;
  #nextDue = 0;
  #timer: NodeJS.Timeout | null = null;

  constructor(periodMs: number, tick: () => void) {
    this.#periodMs = periodMs;
    this.#tick = tick;
  }

  start(): void {
    if (this.#timer) return;
    this.#nextDue = performance.now() + this.#periodMs;
    this.#schedule();
  }

  stop(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
  }

  #schedule(): void {
    this.#timer = setTimeout(() => this.#run(), Math.max(0, this.#nextDue - performance.now()));
  }

  #run(): void {
    const now = performance.now();
    if (now - this.#nextDue > MAX_LATE_TICKS * this.#periodMs) this.#nextDue = now;
    while (this.#timer && this.#nextDue <= now) {
      this.#nextDue += this.#periodMs;
      this.#tick();
    }
    if (this.#timer) this.#schedule();
  }
}

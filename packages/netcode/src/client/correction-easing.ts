import type { Offset } from "./prediction.ts";

/** After this time, about a third of a correction is left to see. */
const EASE_MS = 70;
/** A longer correction, such as a respawn, shows at once. In metres. */
const LONGEST_EASED = 4;

/** Hides corrections from the eye: the picture starts from the old place and slides to the right one. */
export class CorrectionEasing {
  #x = 0;
  #y = 0;
  #since = 0;

  add(correction: Offset, now: number): void {
    const { x, y } = this.at(now);
    this.#x = x - correction.x;
    this.#y = y - correction.y;
    this.#since = now;
    if (Math.hypot(this.#x, this.#y) > LONGEST_EASED) this.#x = this.#y = 0;
  }

  /** How far from the right place to draw the rider. */
  at(now: number): Offset {
    const left = Math.exp(-Math.max(0, now - this.#since) / EASE_MS);
    return { x: this.#x * left, y: this.#y * left };
  }
}

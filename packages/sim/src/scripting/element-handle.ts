import type { Frame } from "./frame.ts";

/** The part of an element's state the simulation owns, whatever its type. */
export type PlacementState = {
  touching: boolean;
  /** Ticks until the element is back. While above zero it is hidden and cannot be touched. */
  asleep: number;
  /** Offset from the place set in the level. */
  dx: number;
  dy: number;
  /** Speed of its last move, in metres per second. A platform hands it on to its rider. */
  vx: number;
  vy: number;
  /** Rotation around the origin, in turns. Positive is counter-clockwise. */
  turn: number;
  /** Still in sight, but nothing can touch it any more. Ends with a sleep. */
  loose: boolean;
};

/** What a hook may do to the element it runs on. */
export class ElementHandle {
  readonly #frame: Frame;
  readonly #state: PlacementState;

  constructor(frame: Frame, state: PlacementState) {
    this.#frame = frame;
    this.#state = state;
  }

  get x(): number {
    return this.#frame.x + this.#state.dx;
  }

  get y(): number {
    return this.#frame.y + this.#state.dy;
  }

  /** Removes the element from play for a number of ticks. */
  sleep(ticks: number): void {
    this.#state.asleep = Math.max(this.#state.asleep, Math.round(ticks));
    this.#state.loose = false;
  }

  /** Leaves the element in sight, but lets everything pass through it until it has slept. */
  loosen(): void {
    this.#state.loose = true;
  }

  /** Moves the element to an offset from its place in the level. */
  moveTo(dx: number, dy: number): void {
    this.#state.dx = dx;
    this.#state.dy = dy;
  }

  /** Rotates the element around its origin. */
  turnTo(turns: number): void {
    this.#state.turn = turns;
  }
}

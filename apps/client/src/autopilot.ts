import { TICK_HZ } from "@skate2die/content";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { cloneWorld, type Level, stepWorld, type World } from "@skate2die/sim";
import type { Driver } from "./ride-screen.ts";

/** Long enough for a high ollie and its landing, short enough to leave the next obstacle for later. */
const LOOKAHEAD_TICKS = 1.1 * TICK_HZ;
/** Enough to come back to the place of a crash. */
const PATIENCE_TICKS = 5 * TICK_HZ;
/** Long enough to crouch, pass a low bar and stand up again. */
const DUCK_TICKS = 28;

const ROLL: Input = { ...EMPTY_INPUT, accel: true };
const OLLIE: Input = { ...ROLL, jump: true, jumpPressed: true };
const HIGH_OLLIE: Input = { ...OLLIE, pop: true };
const DUCK: Input = { ...ROLL, grab: true };
const KICKFLIP: Input = { ...ROLL, jump: true, up: true, upPressed: true };

/** Rides a level on its own by trying each move on a copy of the world. Keeps the main menu alive. */
export class Autopilot implements Driver {
  readonly #level: Level;
  #furthest = Number.NEGATIVE_INFINITY;
  #ticksWithoutProgress = 0;

  constructor(level: Level) {
    this.#level = level;
  }

  /** After the finish, or when some obstacle is too hard. */
  get restartPressed(): boolean {
    return this.#ticksWithoutProgress > PATIENCE_TICKS;
  }

  sample(_now: number, world: Readonly<World>): Input {
    this.#watchProgress(world.player.x);
    const { grounded, kickflip } = world.player;
    if (!grounded) return kickflip === 0 && this.#isSafe(world, KICKFLIP) ? KICKFLIP : ROLL;
    const move = [ROLL, OLLIE, HIGH_OLLIE].find((input) => this.#isSafe(world, input));
    if (move) return move;
    return this.#isSafe(world, DUCK, DUCK_TICKS) ? DUCK : ROLL;
  }

  #watchProgress(x: number): void {
    if (this.restartPressed || x > this.#furthest) {
      this.#furthest = x;
      this.#ticksWithoutProgress = 0;
    } else {
      this.#ticksWithoutProgress += 1;
    }
  }

  #isSafe(world: Readonly<World>, move: Input, hold = 1): boolean {
    const future = cloneWorld(world);
    for (let tick = 0; tick < hold; tick++) stepWorld(future, move, this.#level);
    for (let tick = 0; tick < LOOKAHEAD_TICKS && future.player.bail === 0; tick++) stepWorld(future, ROLL, this.#level);
    return future.player.bail === 0;
  }
}

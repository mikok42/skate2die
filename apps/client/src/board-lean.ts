import { GRAVITY, RIDE_HEIGHT, TICK_DT } from "@skate2die/content";
import { sampleGround, type Level } from "@skate2die/sim";
import type { ViewState } from "./view-state.ts";

const GROUND_RATE = 18;
const AIR_RATE = 7;
const SWING_RATE = 14;
const LANDING_LOOKAHEAD = 90;
const LANDING_TURN_SECONDS = 0.45;

/** Visual slope of the board. The simulation stays unchanged; only the drawing leans. */
export class BoardLean {
  #angle = 0;
  #takeoff = 0;
  #wasGrounded = true;

  get angle(): number {
    return this.#angle;
  }

  reset(): void {
    this.#angle = 0;
    this.#takeoff = 0;
    this.#wasGrounded = true;
  }

  update(level: Level, view: ViewState, dt: number): number {
    const step = Math.max(dt, 0);
    if (view.grounded) {
      const target = groundAngle(level, view.x);
      this.#angle = approach(this.#angle, target, GROUND_RATE, step);
      if (!this.#wasGrounded) this.#angle = approach(this.#angle, target, GROUND_RATE * 2, step);
      this.#takeoff = this.#angle;
    } else if (view.rope.anchor) {
      const { x, y } = view.rope.anchor;
      const target = Math.atan2(view.x - x, y - view.y);
      // The shorter way round, so that a loop over the top does not spin back.
      this.#angle = wrap(approach(this.#angle, this.#angle + wrap(target - this.#angle), SWING_RATE, step));
    } else {
      if (this.#wasGrounded) this.#takeoff = this.#angle;
      const landing = predictLanding(level, view);
      const target = landing ? airTarget(this.#takeoff, landing) : this.#takeoff;
      this.#angle = approach(this.#angle, target, AIR_RATE, step);
    }
    this.#wasGrounded = view.grounded;
    return this.#angle;
  }
}

export function groundAngle(level: Level, x: number): number {
  const ground = sampleGround(level, x);
  if (!ground) return 0;
  return Math.atan2(ground.ty, ground.tx);
}

/** Screen rotation. World y is drawn upward, so the sign flips. Facing does not change the slope. */
export function screenLean(angle: number): number {
  return -angle;
}

function airTarget(takeoff: number, landing: { angle: number; remain: number }): number {
  const turn = Math.max(0, Math.min(1, 1 - landing.remain / LANDING_TURN_SECONDS));
  return takeoff + (landing.angle - takeoff) * turn;
}

function wrap(angle: number): number {
  return angle - Math.round(angle / (2 * Math.PI)) * 2 * Math.PI;
}

function approach(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function predictLanding(level: Level, view: ViewState): { angle: number; remain: number } | null {
  let x = view.x;
  let y = view.y;
  let vx = view.vx;
  let vy = view.vy;
  for (let i = 1; i <= LANDING_LOOKAHEAD; i++) {
    vy -= GRAVITY * TICK_DT;
    x += vx * TICK_DT;
    y += vy * TICK_DT;
    const ground = sampleGround(level, x);
    if (ground && vy <= 0 && y <= ground.y + RIDE_HEIGHT) {
      return { angle: Math.atan2(ground.ty, ground.tx), remain: i * TICK_DT };
    }
  }
  return null;
}

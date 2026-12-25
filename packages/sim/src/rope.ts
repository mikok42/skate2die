import {
  AIR_DRAG,
  GRAVITY,
  MAX_SPEED,
  type Point,
  ROPE_CUSHION,
  ROPE_MIN_LENGTH,
  ROPE_PUMP,
  ROPE_PUMP_TOP_SPEED,
  ROPE_REEL_SPEED,
  SUB_DT,
} from "@skate2die/content";
import type { Input } from "@skate2die/protocol";
import type { Level } from "./level/level.ts";
import { f, length } from "./math.ts";
import type { PlayerState, RopeState, World } from "./types.ts";

/** Rounding left over in the length, in m, and in the speed away from the hook, in m/s. */
const TOLERANCE = 1e-3;

/**
 * The rider's rope. It has no memory of its own: everything is in `world.rope`.
 *
 * The rope only ever turns the rider, so it neither adds nor takes speed. A slack rope is free flight and reels in,
 * which makes it go taut at the point closest to the hook, where the rider already moves along the swing.
 */
export class Rope {
  readonly #world: Readonly<World>;
  readonly #level: Level;

  constructor(world: Readonly<World>, level: Level) {
    this.#world = world;
    this.#level = level;
  }

  get #state(): RopeState {
    return this.#world.rope;
  }

  get #player(): PlayerState {
    return this.#world.player;
  }

  get isCaught(): boolean {
    return this.#state.hook !== null;
  }

  /** Where the rope is tied, or null when the rider holds none. */
  get anchor(): Point | null {
    return this.#state.hook === null ? null : this.#positionOf(this.#state.hook);
  }

  /** Rope to spare between the rider and the hook. */
  get slack(): number {
    return this.anchor ? Math.max(0, this.#state.length - this.#distanceTo(this.anchor)) : 0;
  }

  /** The hook that holding the rope key in the air would catch now. */
  get target(): Point | null {
    const hook = this.#findHook();
    return hook === null ? null : this.#positionOf(hook);
  }

  /** Controls cannot push past the usual limit, but the speed of a swing is kept. */
  get airSpeedLimit(): number {
    return Math.max(MAX_SPEED, this.#state.fling);
  }

  /** Whether the rope turns the rider now. Over the top of a slow swing it does not. */
  get isTaut(): boolean {
    const anchor = this.anchor;
    if (!anchor) return false;
    const { vx, vy } = this.#player;
    const distance = this.#distanceTo(anchor);
    if (distance < this.#state.length - TOLERANCE) return false;
    const { nx, ny } = this.#directionFrom(anchor, distance);
    const away = vx * nx + vy * ny;
    const pull = (vx * vx + vy * vy) / distance - GRAVITY * ny;
    return away > TOLERANCE || (away > -TOLERANCE && pull > 0);
  }

  /** Once a tick. Holding in the air catches the best hook in reach; otherwise the rope lets go. */
  hold(isHeld: boolean): void {
    const state = this.#state;
    if (!isHeld || this.#player.grounded || this.#player.bail > 0 || this.#isHookAsleep) {
      state.hook = null;
    } else if (state.hook === null) {
      state.hook = this.#findHook();
      if (!this.anchor) return;
      state.length = f(this.#distanceTo(this.anchor));
      this.#player.coyote = 0;
    }
  }

  /** One substep of a taut rope: moves the rider around the hook. */
  swing(input: Input): void {
    const p = this.#player;
    const state = this.#state;
    const anchor = this.anchor!;
    const distance = this.#distanceTo(anchor);
    const { nx, ny } = this.#directionFrom(anchor, distance);

    let { away, along } = this.#turn(p.vx * nx + p.vy * ny, p.vy * nx - p.vx * ny);
    const isPayingOut = away > 0;

    along += (this.#pump(input, along, ny) * -ny - GRAVITY * nx - AIR_DRAG * along * Math.abs(along)) * SUB_DT;
    if (isPayingOut) away -= GRAVITY * ny * SUB_DT;

    const x = nx * distance + (nx * away - ny * along) * SUB_DT;
    const y = ny * distance + (ny * away + nx * along) * SUB_DT;
    const reached = length(x, y);
    // A hook that moves away drags the rider no faster than the rope reels in.
    state.length = f(Math.max(state.length, isPayingOut ? reached : reached - ROPE_REEL_SPEED * SUB_DT));

    const outX = x / reached;
    const outY = y / reached;
    p.x = anchor.x + outX * state.length;
    p.y = anchor.y + outY * state.length;
    p.vx = outX * away - outY * along;
    p.vy = outY * away + outX * along;
    state.fling = f(Math.abs(p.vx));
  }

  /** After a substep of free flight: takes in the slack, and gives rope instead of jerking at the end of it. */
  takeUp(): void {
    const anchor = this.anchor;
    if (!anchor) return;
    const reeledIn = Math.max(ROPE_MIN_LENGTH, this.#state.length - ROPE_REEL_SPEED * SUB_DT);
    this.#state.length = f(Math.max(this.#distanceTo(anchor), reeledIn));
  }

  /**
   * Turns speed away from the hook into speed along the swing, as far as the cushion allows in one substep.
   * What is left pulls out some more rope.
   */
  #turn(away: number, along: number): { away: number; along: number } {
    const speed = length(away, along);
    const side = Math.sign(along) || this.#player.facing;
    const turn = (ROPE_CUSHION * SUB_DT) / Math.max(speed, TOLERANCE);
    const turnedAway = away - Math.abs(along) * turn;
    if (turnedAway <= TOLERANCE) return { away: 0, along: side * speed };
    const turnedAlong = along + side * away * turn;
    const scale = speed / length(turnedAway, turnedAlong);
    return { away: turnedAway * scale, along: turnedAlong * scale };
  }

  /** Sideways push of the controls. It stops once the swing is fast enough at its bottom. */
  #pump(input: Input, along: number, ny: number): number {
    const push = (Number(input.accel) - Number(input.reverse)) * ROPE_PUMP;
    const heightAboveBottom = this.#state.length * (1 + ny);
    const isFastEnough = along * along + 2 * GRAVITY * heightAboveBottom >= ROPE_PUMP_TOP_SPEED * ROPE_PUMP_TOP_SPEED;
    return isFastEnough && push * this.#player.vx > 0 ? 0 : push;
  }

  get #isHookAsleep(): boolean {
    const { hook } = this.#state;
    return hook !== null && this.#world.elements[hook]!.asleep > 0;
  }

  /** The nearest hook ahead, or the nearest one behind when there is none. */
  #findHook(): number | null {
    const p = this.#player;
    const heading = Math.sign(p.vx) || p.facing;
    let best: { hook: number; isAhead: boolean; distance: number } | null = null;
    for (const [hook, { element }] of this.#level.elements.entries()) {
      if (!element.holdsRope || !this.#world.elements[hook]!.touching) continue;
      const at = this.#positionOf(hook);
      const isAhead = (at.x - p.x) * heading >= 0;
      const distance = this.#distanceTo(at);
      const isBetter = !best || (isAhead === best.isAhead ? distance < best.distance : isAhead);
      if (isBetter) best = { hook, isAhead, distance };
    }
    return best && best.hook;
  }

  #positionOf(hook: number): Point {
    return this.#level.elements[hook]!.position(this.#world.elements[hook]!);
  }

  #distanceTo(anchor: Point): number {
    return length(this.#player.x - anchor.x, this.#player.y - anchor.y);
  }

  /** Unit vector from the hook to the rider. */
  #directionFrom(anchor: Point, distance: number): { nx: number; ny: number } {
    return { nx: (this.#player.x - anchor.x) / distance, ny: (this.#player.y - anchor.y) / distance };
  }
}

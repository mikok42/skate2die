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
import { blockingCorner, catchPoint, findAim, lineClear } from "./rope-aim.ts";
import type { PlayerState, RopeState, World } from "./types.ts";

/** Rounding left over in the length, in m, and in the speed away from the hook, in m/s. */
const TOLERANCE = 1e-3;

/**
 * The rider's rope. It has no memory of its own: everything is in `world.rope`.
 *
 * The rope only ever turns the rider, so it neither adds nor takes speed. A slack rope is free flight and reels in,
 * which makes it go taut at the point closest to the catch, where the rider already moves along the swing.
 *
 * When the straight rope would cross a corner, it wraps around that corner and swings from there.
 * When the catch is visible again, the wrap lets go.
 */
export class Rope {
  readonly #world: World;
  readonly #level: Level;

  constructor(world: World, level: Level) {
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
    return this.#state.hook !== null || this.#state.onTerrain;
  }

  /** Where the rope is tied, or null when the rider holds none. */
  get anchor(): Point | null {
    if (!this.isCaught) return null;
    if (this.#state.wrapX !== null && this.#state.wrapY !== null) {
      return { x: this.#state.wrapX, y: this.#state.wrapY };
    }
    return this.#catch();
  }

  /** Rope to spare between the rider and the current pivot. */
  get slack(): number {
    const pivot = this.anchor;
    return pivot ? Math.max(0, this.#swingLength() - this.#distanceTo(pivot)) : 0;
  }

  /** The point that holding the rope key in the air would catch now. */
  get target(): Point | null {
    return findAim(this.#world, this.#level)?.at ?? null;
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
    if (distance < this.#swingLength() - TOLERANCE) return false;
    const { nx, ny } = this.#directionFrom(anchor, distance);
    const away = vx * nx + vy * ny;
    const pull = (vx * vx + vy * vy) / distance - GRAVITY * ny;
    return away > TOLERANCE || (away > -TOLERANCE && pull > 0);
  }

  /** Once a tick. Holding in the air catches the best point in reach; otherwise the rope lets go. */
  hold(isHeld: boolean): void {
    const state = this.#state;
    if (!isHeld || this.#player.grounded || this.#player.bail > 0 || this.#catchGone) {
      this.#clear();
      return;
    }
    if (!this.isCaught) {
      const aim = findAim(this.#world, this.#level);
      if (!aim) return;
      state.hook = aim.hook;
      state.onTerrain = aim.onTerrain;
      state.x = aim.x;
      state.y = aim.y;
      state.wrapX = null;
      state.wrapY = null;
      const at = this.#catch();
      if (!at) {
        this.#clear();
        return;
      }
      state.length = f(this.#distanceTo(at));
      this.#player.coyote = 0;
    }
    this.#wrap();
  }

  /** One substep of a taut rope: moves the rider around the pivot. */
  swing(input: Input): void {
    this.#wrap();
    const p = this.#player;
    const state = this.#state;
    const anchor = this.anchor!;
    const distance = this.#distanceTo(anchor);
    const { nx, ny } = this.#directionFrom(anchor, distance);
    const swingLength = this.#swingLength();

    let { away, along } = this.#turn(p.vx * nx + p.vy * ny, p.vy * nx - p.vx * ny);
    const isPayingOut = away > 0;

    along += (this.#pump(input, along, ny) * -ny - GRAVITY * nx - AIR_DRAG * along * Math.abs(along)) * SUB_DT;
    if (isPayingOut) away -= GRAVITY * ny * SUB_DT;

    const x = nx * distance + (nx * away - ny * along) * SUB_DT;
    const y = ny * distance + (ny * away + nx * along) * SUB_DT;
    const reached = length(x, y);
    // A catch that moves away drags the rider no faster than the rope reels in.
    const next = Math.max(swingLength, isPayingOut ? reached : reached - ROPE_REEL_SPEED * SUB_DT);
    this.#setSwingLength(next);

    const outX = x / reached;
    const outY = y / reached;
    p.x = anchor.x + outX * this.#swingLength();
    p.y = anchor.y + outY * this.#swingLength();
    p.vx = outX * away - outY * along;
    p.vy = outY * away + outX * along;
    state.fling = f(Math.abs(p.vx));
  }

  /** After a substep of free flight: takes in the slack, and gives rope instead of jerking at the end of it. */
  takeUp(): void {
    this.#wrap();
    const anchor = this.anchor;
    if (!anchor) return;
    const reeledIn = Math.max(ROPE_MIN_LENGTH, this.#swingLength() - ROPE_REEL_SPEED * SUB_DT);
    this.#setSwingLength(Math.max(this.#distanceTo(anchor), reeledIn));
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
    const heightAboveBottom = this.#swingLength() * (1 + ny);
    const isFastEnough = along * along + 2 * GRAVITY * heightAboveBottom >= ROPE_PUMP_TOP_SPEED * ROPE_PUMP_TOP_SPEED;
    return isFastEnough && push * this.#player.vx > 0 ? 0 : push;
  }

  get #catchGone(): boolean {
    if (!this.isCaught) return false;
    return this.#catch() === null;
  }

  #catch(): Point | null {
    return catchPoint(this.#world, this.#level, this.#state);
  }

  #swingLength(): number {
    const catchAt = this.#catch();
    if (!catchAt || this.#state.wrapX === null || this.#state.wrapY === null) return this.#state.length;
    const wrap = length(catchAt.x - this.#state.wrapX, catchAt.y - this.#state.wrapY);
    return Math.max(ROPE_MIN_LENGTH, this.#state.length - wrap);
  }

  #setSwingLength(swing: number): void {
    const catchAt = this.#catch();
    if (!catchAt || this.#state.wrapX === null || this.#state.wrapY === null) {
      this.#state.length = f(swing);
      return;
    }
    const wrap = length(catchAt.x - this.#state.wrapX, catchAt.y - this.#state.wrapY);
    this.#state.length = f(swing + wrap);
  }

  /** Wraps the rope around a corner in the way, and unwraps when the catch is visible again. */
  #wrap(): void {
    const catchAt = this.#catch();
    if (!catchAt) return;
    const rider = this.#player;
    const ignore = this.#state;
    if (lineClear(this.#world, this.#level, rider, catchAt, ignore)) {
      this.#state.wrapX = null;
      this.#state.wrapY = null;
      return;
    }
    const from = this.anchor ?? rider;
    const corner = blockingCorner(this.#world, this.#level, from, catchAt, ignore)
      ?? blockingCorner(this.#world, this.#level, rider, catchAt, ignore);
    if (!corner) return;
    this.#state.wrapX = f(corner.x);
    this.#state.wrapY = f(corner.y);
  }

  #clear(): void {
    const state = this.#state;
    state.hook = null;
    state.onTerrain = false;
    state.x = 0;
    state.y = 0;
    state.wrapX = null;
    state.wrapY = null;
    state.length = 0;
  }

  #distanceTo(anchor: Point): number {
    return length(this.#player.x - anchor.x, this.#player.y - anchor.y);
  }

  /** Unit vector from the pivot to the rider. */
  #directionFrom(anchor: Point, distance: number): { nx: number; ny: number } {
    return { nx: (this.#player.x - anchor.x) / distance, ny: (this.#player.y - anchor.y) / distance };
  }
}

import { MAX_SPEED, OLLIE_POP_TICKS, type Track } from "@skate2die/content";
import { clamp } from "../math.ts";
import { sampleGround } from "../terrain.ts";
import type { PlayerState, World } from "../types.ts";
import { beginCrash } from "../world.ts";

/** What a hook may know about a rider and do to them. Nothing affects a rider who has crashed or finished. */
export class Rider {
  readonly #world: World;
  readonly #track: Track;

  constructor(world: World, track: Track) {
    this.#world = world;
    this.#track = track;
  }

  get #player(): PlayerState {
    return this.#world.player;
  }

  get x(): number {
    return this.#player.x;
  }

  get y(): number {
    return this.#player.y;
  }

  /** Horizontal speed in the air, speed along the track on the ground. Negative is to the left. */
  get speed(): number {
    return this.#player.grounded ? this.#player.speed : this.#player.vx;
  }

  get grounded(): boolean {
    return this.#player.grounded;
  }

  get isRiding(): boolean {
    return this.#world.crashTicks === 0 && !this.#world.finished;
  }

  /** Adds speed along the track, or horizontally in the air. Negative pushes to the left. */
  push(amount: number): void {
    if (!this.isRiding) return;
    const p = this.#player;
    const speed = clamp(this.speed + amount, -MAX_SPEED, MAX_SPEED);
    const ground = p.grounded ? sampleGround(this.#track, p.x) : null;
    p.speed = speed;
    p.vx = ground ? speed * ground.tx : speed;
    if (ground) p.vy = speed * ground.ty;
  }

  /** Throws the rider up at the given speed and keeps the horizontal motion. */
  launch(upSpeed: number): void {
    if (!this.isRiding) return;
    const p = this.#player;
    p.vy = upSpeed;
    p.grounded = false;
    p.jumping = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
    p.popAnim = OLLIE_POP_TICKS;
  }

  crash(): void {
    beginCrash(this.#world);
  }

  /** Later crashes put the rider back at `x`. Going back to an earlier checkpoint changes nothing. */
  saveCheckpoint(x: number): void {
    if (!this.isRiding) return;
    this.#world.respawnX = Math.max(this.#world.respawnX, x);
  }

  finish(): void {
    if (!this.isRiding) return;
    this.#world.finished = true;
    this.#world.finishTicks = this.#world.runTicks;
  }
}

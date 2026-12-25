import type { Point } from "@skate2die/content";
import { Graphics } from "pixi.js";
import { PIXELS_PER_METRE as SCALE } from "./pixi-brush.ts";
import type { ViewState } from "./view-state.ts";

const ROPE_COLOR = 0xf4efe4;
const HOOK_COLOR = 0xffd166;
const BURST_SECONDS = 0.22;
const RAYS = 6;

type Burst = Point & { age: number };

/** Draws the rope, the point in reach, a miss, and a small burst where the rope is caught or let go. In world pixels. */
export class RopeView {
  readonly graphics = new Graphics();
  #bursts: Burst[] = [];
  #wasCaught = false;
  #wasHeld = false;
  #time = 0;

  reset(): void {
    this.#bursts = [];
    this.#wasCaught = false;
    this.#wasHeld = false;
  }

  /** `hand` is where the rider holds the rope. */
  draw({ rope, grounded }: ViewState, hand: Point, dt: number, ropeHeld = false): void {
    this.#time += dt;
    this.#bursts = this.#bursts.filter((burst) => (burst.age += dt) < BURST_SECONDS);
    const hook = rope.anchor && toPixels(rope.anchor);
    if (!!hook !== this.#wasCaught) this.#bursts.push({ ...(hook ?? hand), age: 0 });
    this.#wasCaught = !!hook;
    const missed = ropeHeld && !this.#wasHeld && !grounded && !rope.anchor && !rope.target;
    this.#wasHeld = ropeHeld;

    this.graphics.clear();
    if (hook) this.#rope(hand, hook, rope.slack * SCALE);
    else if (rope.target && !grounded) this.#highlight(toPixels(rope.target));
    if (missed) this.#bursts.push({ ...hand, age: 0 });
    for (const burst of this.#bursts) this.#burst(burst);
  }

  #rope(hand: Point, hook: Point, slack: number): void {
    const sag = { x: (hand.x + hook.x) / 2, y: (hand.y + hook.y) / 2 + slack };
    this.graphics.moveTo(hand.x, hand.y).quadraticCurveTo(sag.x, sag.y, hook.x, hook.y);
    this.graphics.stroke({ width: 3, color: ROPE_COLOR, cap: "round" });
    this.graphics.circle(hook.x, hook.y, 13).stroke({ width: 3, color: HOOK_COLOR });
  }

  #highlight({ x, y }: Point): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.#time * 14);
    this.graphics.circle(x, y, 17 + pulse * 5).fill({ color: HOOK_COLOR, alpha: 0.25 });
    this.graphics.stroke({ width: 4, color: 0xffffff });
  }

  #burst({ x, y, age }: Burst): void {
    const progress = age / BURST_SECONDS;
    const inner = 8 + progress * 14;
    const outer = inner + 9 * (1 - progress);
    for (let i = 0; i < RAYS; i++) {
      const angle = (i / RAYS) * Math.PI * 2;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      this.graphics.moveTo(x + dx * inner, y + dy * inner).lineTo(x + dx * outer, y + dy * outer);
    }
    this.graphics.stroke({ width: 3, color: HOOK_COLOR, alpha: 1 - progress });
  }
}

function toPixels({ x, y }: Point): Point {
  return { x: x * SCALE, y: -y * SCALE };
}

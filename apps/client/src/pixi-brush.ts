import type { Point } from "@skate2die/content";
import type { Brush } from "@skate2die/sim";
import type { Graphics } from "pixi.js";

export const PIXELS_PER_METRE = 42;

/** Draws elements with Pixi: metres to pixels, y up to y down. */
export class PixiBrush implements Brush {
  readonly #graphics: Graphics;

  constructor(graphics: Graphics) {
    this.#graphics = graphics;
  }

  rect(x: number, y: number, width: number, height: number, color: number, radius = 0): void {
    const s = PIXELS_PER_METRE;
    this.#graphics.roundRect(x * s, -(y + height) * s, width * s, height * s, radius * s).fill({ color });
  }

  circle(x: number, y: number, radius: number, color: number): void {
    const s = PIXELS_PER_METRE;
    this.#graphics.circle(x * s, -y * s, radius * s).fill({ color });
  }

  polygon(points: readonly Point[], color: number): void {
    const s = PIXELS_PER_METRE;
    this.#graphics.poly(points.flatMap(({ x, y }) => [x * s, -y * s])).fill({ color });
  }
}

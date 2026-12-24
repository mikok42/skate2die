import type { Point } from "@skate2die/content";
import type { Brush } from "@skate2die/sim";

/** Draws elements on a plain 2D canvas, for small pictures in the panels. */
export class CanvasBrush implements Brush {
  readonly #context: CanvasRenderingContext2D;

  /** `context` must already be scaled to metres with y pointing up. */
  constructor(context: CanvasRenderingContext2D) {
    this.#context = context;
  }

  rect(x: number, y: number, width: number, height: number, color: number, radius = 0): void {
    this.#context.beginPath();
    this.#context.roundRect(x, y, width, height, radius);
    this.#fill(color);
  }

  circle(x: number, y: number, radius: number, color: number): void {
    this.#context.beginPath();
    this.#context.arc(x, y, radius, 0, Math.PI * 2);
    this.#fill(color);
  }

  polygon(points: readonly Point[], color: number): void {
    this.#context.beginPath();
    for (const { x, y } of points) this.#context.lineTo(x, y);
    this.#fill(color);
  }

  #fill(color: number): void {
    this.#context.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
    this.#context.fill();
  }
}

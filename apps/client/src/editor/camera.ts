import type { Point } from "@skate2die/content";
import type { Bounds } from "@skate2die/sim";

const MIN_ZOOM = 2;
const MAX_ZOOM = 200;
const FIT_MARGIN = 0.9;

/** Maps world metres to screen pixels. `zoom` is pixels per metre. */
export class Camera {
  #center: Point = { x: 0, y: 0 };
  #zoom = 42;
  #width = 1;
  #height = 1;

  get zoom(): number {
    return this.#zoom;
  }

  resize(width: number, height: number): void {
    this.#width = width;
    this.#height = height;
  }

  toScreen({ x, y }: Point): Point {
    return {
      x: this.#width / 2 + (x - this.#center.x) * this.#zoom,
      y: this.#height / 2 - (y - this.#center.y) * this.#zoom,
    };
  }

  toWorld({ x, y }: Point): Point {
    return {
      x: this.#center.x + (x - this.#width / 2) / this.#zoom,
      y: this.#center.y - (y - this.#height / 2) / this.#zoom,
    };
  }

  /** Visible part of the world. */
  get bounds(): Bounds {
    const topLeft = this.toWorld({ x: 0, y: 0 });
    const bottomRight = this.toWorld({ x: this.#width, y: this.#height });
    return { left: topLeft.x, right: bottomRight.x, bottom: bottomRight.y, top: topLeft.y };
  }

  panBy(dx: number, dy: number): void {
    this.#center = { x: this.#center.x - dx / this.#zoom, y: this.#center.y + dy / this.#zoom };
  }

  /** Zooms while the world under `screen` stays where it is. */
  zoomAt(screen: Point, factor: number): void {
    const before = this.toWorld(screen);
    this.#zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.#zoom * factor));
    const after = this.toWorld(screen);
    this.#center = { x: this.#center.x + before.x - after.x, y: this.#center.y + before.y - after.y };
  }

  zoomBy(factor: number): void {
    this.zoomAt({ x: this.#width / 2, y: this.#height / 2 }, factor);
  }

  fit({ left, right, bottom, top }: Bounds): void {
    this.#center = { x: (left + right) / 2, y: (bottom + top) / 2 };
    const zoom = Math.min(this.#width / (right - left), this.#height / (top - bottom)) * FIT_MARGIN;
    this.#zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
  }
}

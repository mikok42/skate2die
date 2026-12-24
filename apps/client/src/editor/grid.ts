import type { Point } from "@skate2die/content";

export const GRID_SIZES = [0.25, 0.5, 1, 2] as const;

/** Whole millimetres, so that level files hold no floating point noise. */
export function tidy(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export class Grid {
  size = 0.5;
  enabled = true;

  snap(value: number): number {
    return tidy(this.enabled ? Math.round(value / this.size) * this.size : value);
  }

  snapPoint({ x, y }: Point): Point {
    return { x: this.snap(x), y: this.snap(y) };
  }
}

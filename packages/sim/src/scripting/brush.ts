import type { Point } from "@skate2die/content";

/** Drawing surface for elements. Units are metres, y points up, colours are 0xrrggbb. */
export interface Brush {
  /** `x` and `y` are the bottom left corner. */
  rect(x: number, y: number, width: number, height: number, color: number, radius?: number): void;
  circle(x: number, y: number, radius: number, color: number): void;
  polygon(points: readonly Point[], color: number): void;
}

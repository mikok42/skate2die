import type { Point } from "@skate2die/content";

export type Pointer = {
  /** Position in the level, in metres. */
  at: Point;
  /** How far off a small target the pointer may be, in metres. */
  reach: number;
  /** Alt: ignore the grid and the ground. */
  free: boolean;
  /** Shift: keep the tool after using it. */
  repeat: boolean;
};

/** What a tool may draw to show what a click would do. */
export interface Preview {
  dot(at: Point): void;
  line(from: Point, to: Point): void;
  element(type: string, at: Point): void;
}

/** Decides what the pointer does on the canvas. */
export interface Tool {
  readonly id: string;
  readonly hint: string;
  /** Returns false when it has no use for the press, which then pans the view. */
  press(pointer: Pointer): boolean;
  drag(pointer: Pointer): void;
  release(): void;
  /** Drops anything half done. Returns false if there was nothing to drop. */
  cancel(): boolean;
  preview?(preview: Preview, pointer: Pointer): void;
}

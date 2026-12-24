import type { Point } from "@skate2die/content";
import type { LevelData } from "@skate2die/sim";
import type { Grid } from "../grid.ts";

/** Something in the level that can be selected. Refers to the level data, never holds a copy of it. */
export interface Item {
  /** The same for two items that point at the same thing. */
  readonly key: string;
  exists(level: LevelData): boolean;
  position(level: LevelData): Point;
  /** The place nearest to `to` that suits this item. */
  snap(level: LevelData, to: Point, grid: Grid): Point;
  moveTo(level: LevelData, to: Point): LevelData;
  /** Missing on items that must stay in the level. */
  remove?(level: LevelData): LevelData;
  duplicate?(level: LevelData): { level: LevelData; copy: Item };
}

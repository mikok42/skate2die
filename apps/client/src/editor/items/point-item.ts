import type { Point } from "@skate2die/content";
import type { LevelData } from "@skate2die/sim";
import type { Grid } from "../grid.ts";
import { withTerrain } from "../level-edit.ts";
import { movePoint, pointAt, type PointRef, removePoint } from "../terrain-edit.ts";
import type { Item } from "./item.ts";

/** A corner of the ground. */
export class PointItem implements Item {
  readonly ref: PointRef;

  constructor(ref: PointRef) {
    this.ref = ref;
  }

  get key(): string {
    return `point:${this.ref.section}:${this.ref.index}`;
  }

  exists(level: LevelData): boolean {
    return pointAt(level.terrain, this.ref) !== undefined;
  }

  position(level: LevelData): Point {
    return pointAt(level.terrain, this.ref)!;
  }

  snap(_level: LevelData, to: Point, grid: Grid): Point {
    return grid.snapPoint(to);
  }

  moveTo(level: LevelData, to: Point): LevelData {
    return withTerrain(level, movePoint(level.terrain, this.ref, to));
  }

  remove(level: LevelData): LevelData {
    return withTerrain(level, removePoint(level.terrain, this.ref));
  }
}

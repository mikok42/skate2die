import type { Point } from "@skate2die/content";
import type { LevelData } from "@skate2die/sim";
import type { Grid } from "../grid.ts";
import { groundAt } from "../level-edit.ts";
import type { Item } from "./item.ts";

/** Where the ride starts. Always on the ground. */
export class SpawnItem implements Item {
  readonly key = "spawn";

  exists(): boolean {
    return true;
  }

  position(level: LevelData): Point {
    return { x: level.spawnX, y: groundAt(level.terrain, level.spawnX) ?? 0 };
  }

  snap(_level: LevelData, to: Point, grid: Grid): Point {
    return grid.snapPoint(to);
  }

  moveTo(level: LevelData, { x }: Point): LevelData {
    return { ...level, spawnX: x };
  }
}

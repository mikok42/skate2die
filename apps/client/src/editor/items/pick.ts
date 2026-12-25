import type { Point } from "@skate2die/content";
import type { Level } from "@skate2die/sim";
import { ElementItem } from "./element-item.ts";
import type { Item } from "./item.ts";
import { PointItem } from "./point-item.ts";
import { SpawnItem } from "./spawn-item.ts";

/** Height of the start marker above the ground, clear of the ground point it may stand on. */
export const SPAWN_MARKER_HEIGHT = 1.4;

/** The item under `at`. `reach` is how far off a small target the pointer may be, in metres. */
export function pickItem(level: Level, at: Point, reach: number): Item | null {
  return pickSpawn(level, at, reach) ?? pickPoint(level, at, reach) ?? pickElement(level, at);
}

export function pickPoint(level: Level, at: Point, reach: number): PointItem | null {
  for (const [section, item] of level.data.terrain.entries()) {
    const index = item.points.findIndex((point) => distance(point, at) <= reach);
    if (index >= 0) return new PointItem({ section, index });
  }
  return null;
}

function pickSpawn(level: Level, at: Point, reach: number): SpawnItem | null {
  const spawn = new SpawnItem();
  const { x, y } = spawn.position(level.data);
  return distance({ x, y: y + SPAWN_MARKER_HEIGHT }, at) <= reach * 1.5 ? spawn : null;
}

/** The last element is drawn on top, so it is the first to be picked. */
function pickElement(level: Level, at: Point): ElementItem | null {
  const hit = level.elements.findLast(({ element, frame }) => {
    const { x, y } = frame.toLocal(at);
    const { left, right, bottom, top } = element.shape.bounds;
    return x >= left && x <= right && y >= bottom && y <= top;
  });
  return hit ? new ElementItem(hit.id) : null;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

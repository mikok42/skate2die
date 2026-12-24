import type { Point } from "@skate2die/content";
import type { LevelData } from "@skate2die/sim";
import { tidy } from "./grid.ts";

export type Terrain = LevelData["terrain"];
export type PointRef = { section: number; index: number };

const MIN_STEP = 0.1;

export function pointAt(terrain: Terrain, { section, index }: PointRef): Point | undefined {
  return terrain[section]?.[index];
}

/** Moves a point, keeping it between its neighbours so that the ground still runs left to right. */
export function movePoint(terrain: Terrain, ref: PointRef, to: Point): Terrain {
  const min = pointAt(terrain, { ...ref, index: ref.index - 1 })?.x ?? null;
  const max = pointAt(terrain, { ...ref, index: ref.index + 1 })?.x ?? null;
  const left = min === null ? (terrain[ref.section - 1]?.at(-1)?.x ?? -Infinity) : min + MIN_STEP;
  const right = max === null ? (terrain[ref.section + 1]?.[0]?.x ?? Infinity) : max - MIN_STEP;
  const point = { x: tidy(Math.max(left, Math.min(right, to.x))), y: to.y };
  return replaceSection(terrain, ref.section, (points) => points.with(ref.index, point));
}

export function insertPoint(terrain: Terrain, { section, index }: PointRef, point: Point): Terrain {
  return replaceSection(terrain, section, (points) => points.toSpliced(index, 0, point));
}

/** Removes a point. A section left with one point goes too. */
export function removePoint(terrain: Terrain, { section, index }: PointRef): Terrain {
  if (terrain[section]!.length <= 2) return terrain.toSpliced(section, 1);
  return replaceSection(terrain, section, (points) => points.toSpliced(index, 1));
}

/** Adds a section between two points and returns the place of its right end. Null if it would cover other ground. */
export function addSection(terrain: Terrain, a: Point, b: Point): { terrain: Terrain; end: PointRef } | null {
  const [from, to] = a.x < b.x ? [a, b] : [b, a];
  if (to.x - from.x < MIN_STEP) return null;
  if (terrain.some((points) => from.x < points.at(-1)!.x && to.x > points[0]!.x)) return null;
  const section = terrain.filter((points) => points[0]!.x < from.x).length;
  return { terrain: terrain.toSpliced(section, 0, [from, to]), end: { section, index: 1 } };
}

/** Continues a section from one of its ends. Null if `from` is not an end facing `to`, or other ground is in the way. */
export function extendSection(terrain: Terrain, from: PointRef, to: Point): { terrain: Terrain; end: PointRef } | null {
  const points = terrain[from.section];
  if (!points) return null;
  const first = points[0]!;
  const last = points.at(-1)!;
  if (from.index === points.length - 1 && to.x >= last.x + MIN_STEP) {
    if (to.x > (terrain[from.section + 1]?.[0]?.x ?? Infinity)) return null;
    const end = { section: from.section, index: points.length };
    return { terrain: insertPoint(terrain, end, to), end };
  }
  if (from.index === 0 && to.x <= first.x - MIN_STEP) {
    if (to.x < (terrain[from.section - 1]?.at(-1)?.x ?? -Infinity)) return null;
    return { terrain: insertPoint(terrain, from, to), end: from };
  }
  return null;
}

/** Place for a new point on the ground line near `at`, if the line passes within `reach`. */
export function findSegment(terrain: Terrain, at: Point, reach: number): PointRef | null {
  for (const [section, points] of terrain.entries()) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      if (at.x <= a.x + MIN_STEP || at.x >= b.x - MIN_STEP) continue;
      if (distanceToSegment(at, a, b) <= reach) return { section, index: i };
    }
  }
  return null;
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function replaceSection(terrain: Terrain, section: number, change: (points: readonly Point[]) => readonly Point[]): Terrain {
  return terrain.with(section, change(terrain[section]!));
}

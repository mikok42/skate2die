import type { Point } from "@skate2die/content";
import { colourForIndex, DEFAULT_TERRAIN_COLOUR, type LevelData, type TerrainSection } from "@skate2die/sim";
import { tidy } from "./grid.ts";

export type Terrain = LevelData["terrain"];
export type PointRef = { section: number; index: number };

const MIN_STEP = 0.1;

export function pointsOf(terrain: Terrain): Point[][] {
  return terrain.map((section) => [...section.points]);
}

export function pointAt(terrain: Terrain, { section, index }: PointRef): Point | undefined {
  return terrain[section]?.points[index];
}

/** Moves a point, keeping it between its neighbours so that the ground still runs left to right. */
export function movePoint(terrain: Terrain, ref: PointRef, to: Point): Terrain {
  const min = pointAt(terrain, { ...ref, index: ref.index - 1 })?.x ?? null;
  const max = pointAt(terrain, { ...ref, index: ref.index + 1 })?.x ?? null;
  const left = min === null ? (terrain[ref.section - 1]?.points.at(-1)?.x ?? -Infinity) : min + MIN_STEP;
  const right = max === null ? (terrain[ref.section + 1]?.points[0]?.x ?? Infinity) : max - MIN_STEP;
  const point = { x: tidy(Math.max(left, Math.min(right, to.x))), y: to.y };
  return replacePoints(terrain, ref.section, (points) => points.with(ref.index, point));
}

export function insertPoint(terrain: Terrain, { section, index }: PointRef, point: Point): Terrain {
  return replacePoints(terrain, section, (points) => points.toSpliced(index, 0, point));
}

/** Removes a point. A section left with one point goes too. */
export function removePoint(terrain: Terrain, { section, index }: PointRef): Terrain {
  if (terrain[section]!.points.length <= 2) return terrain.toSpliced(section, 1);
  return replacePoints(terrain, section, (points) => points.toSpliced(index, 1));
}

/** Adds a section between two points and returns the place of its right end. Null if it would cover other ground. */
export function addSection(terrain: Terrain, a: Point, b: Point): { terrain: Terrain; end: PointRef } | null {
  const [from, to] = a.x < b.x ? [a, b] : [b, a];
  if (to.x - from.x < MIN_STEP) return null;
  if (terrain.some((section) => from.x < section.points.at(-1)!.x && to.x > section.points[0]!.x)) return null;
  const section = terrain.filter((item) => item.points[0]!.x < from.x).length;
  const added: TerrainSection = { colour: colourForJoin(terrain, from, to), points: [from, to] };
  return { terrain: terrain.toSpliced(section, 0, added), end: { section, index: 1 } };
}

/** Continues a section from one of its ends. Null if `from` is not an end facing `to`, or other ground is in the way. */
export function extendSection(terrain: Terrain, from: PointRef, to: Point): { terrain: Terrain; end: PointRef } | null {
  const section = terrain[from.section];
  if (!section) return null;
  const first = section.points[0]!;
  const last = section.points.at(-1)!;
  if (from.index === section.points.length - 1 && to.x >= last.x + MIN_STEP) {
    if (to.x > (terrain[from.section + 1]?.points[0]?.x ?? Infinity)) return null;
    const end = { section: from.section, index: section.points.length };
    return { terrain: insertPoint(terrain, end, to), end };
  }
  if (from.index === 0 && to.x <= first.x - MIN_STEP) {
    if (to.x < (terrain[from.section - 1]?.points.at(-1)?.x ?? -Infinity)) return null;
    return { terrain: insertPoint(terrain, from, to), end: from };
  }
  return null;
}

/** Place for a new point on the ground line near `at`, if the line passes within `reach`. */
export function findSegment(terrain: Terrain, at: Point, reach: number): PointRef | null {
  for (const [section, item] of terrain.entries()) {
    const points = item.points;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      if (at.x <= a.x + MIN_STEP || at.x >= b.x - MIN_STEP) continue;
      if (distanceToSegment(at, a, b) <= reach) return { section, index: i };
    }
  }
  return null;
}

export function setSectionColour(terrain: Terrain, section: number, colour: number): Terrain {
  const current = terrain[section];
  if (!current) return terrain;
  return terrain.with(section, { ...current, colour });
}

/** Same colour as the piece the new section meets; otherwise the nearest piece, otherwise the first palette colour. */
export function colourForJoin(terrain: Terrain, from: Point, to: Point): number {
  const left = terrain.findLast((section) => section.points.at(-1)!.x <= from.x);
  const right = terrain.find((section) => section.points[0]!.x >= to.x);
  if (left && left.points.at(-1)!.x === from.x) return left.colour;
  if (right && right.points[0]!.x === to.x) return right.colour;
  if (left) return left.colour;
  if (right) return right.colour;
  return terrain.length === 0 ? DEFAULT_TERRAIN_COLOUR : colourForIndex(terrain.length);
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function replacePoints(terrain: Terrain, section: number, change: (points: readonly Point[]) => readonly Point[]): Terrain {
  const current = terrain[section]!;
  return terrain.with(section, { ...current, points: change(current.points) });
}

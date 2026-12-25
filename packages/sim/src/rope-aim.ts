import { ROPE_RANGE, type Point, type Track } from "@skate2die/content";
import type { Level } from "./level/level.ts";
import type { PlacedElement } from "./level/placed-element.ts";
import { length } from "./math.ts";
import { sampleGround, terrainCorners, terrainLips } from "./terrain.ts";
import type { World } from "./types.ts";

/** How far apart terrain samples sit, in m. */
const SAMPLE = 0.5;
/** How far a side sample may sit from the lip, in m. */
const SIDE_DEPTH = 6;
/** Clearance so a line that only grazes a surface still counts as clear. */
const GRAZE = 0.04;
/** A hook this much worse than a surface still wins. */
export const HOOK_BONUS = 0.35;

export type Aim = {
  /** Element index, or null for terrain. */
  hook: number | null;
  onTerrain: boolean;
  /** Local to the element, or world for terrain. */
  x: number;
  y: number;
  at: Point;
  score: number;
  isHook: boolean;
};

/** The point holding E would catch, or null. */
export function findAim(world: World, level: Level): Aim | null {
  const rider = world.player;
  const heading = Math.sign(rider.vx) || rider.facing;
  let best: Aim | null = null;
  for (const aim of candidates(world, level)) {
    if (aim.at.y <= rider.y) continue;
    if ((aim.at.x - rider.x) * heading < -0.05) continue;
    const reach = aim.isHook ? hookRange(level, aim.hook!) : ROPE_RANGE;
    if (length(aim.at.x - rider.x, aim.at.y - rider.y) > reach) continue;
    if (!lineClear(world, level, rider, aim.at, aim)) continue;
    aim.score = swingScore(rider, aim);
    if (!best || better(aim, best)) best = aim;
  }
  return best;
}

export function lineClear(
  world: World,
  level: Level,
  from: Point,
  to: Point,
  ignore?: Pick<Aim, "hook" | "onTerrain"> | null,
): boolean {
  const distance = length(to.x - from.x, to.y - from.y);
  if (distance < 1e-4) return true;
  const steps = Math.max(2, Math.ceil(distance / 0.2));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    if (insideTerrain(level, x, y) && !nearPoint(to, x, y)) return false;
    if (insideSolid(world, level, x, y, ignore)) return false;
  }
  return !insideTerrain(level, to.x, to.y - GRAZE) || nearSurface(level, to);
}

/** First corner the straight rope would catch, or null when the line is clear. */
export function blockingCorner(
  world: World,
  level: Level,
  from: Point,
  to: Point,
  ignore?: Pick<Aim, "hook" | "onTerrain"> | null,
): Point | null {
  if (lineClear(world, level, from, to, ignore)) return null;
  let best: Point | null = null;
  let bestGap = Infinity;
  for (const corner of corners(world, level)) {
    if (!lineClear(world, level, from, corner, ignore)) continue;
    const gap = distanceToSegment(corner, from, to);
    if (gap < bestGap) {
      best = corner;
      bestGap = gap;
    }
  }
  return best;
}

export function catchPoint(world: World, level: Level, aim: Pick<Aim, "hook" | "onTerrain" | "x" | "y">): Point | null {
  if (aim.onTerrain) return { x: aim.x, y: aim.y };
  if (aim.hook === null) return null;
  const placed = level.elements[aim.hook];
  const state = world.elements[aim.hook];
  if (!placed || !state || state.asleep > 0) return null;
  if (placed.element.holdsRope) return placed.position(state);
  const local = placed.frame.toWorld({ x: aim.x, y: aim.y });
  return { x: local.x + state.dx, y: local.y + state.dy };
}

export function localCatch(placed: PlacedElement, state: { dx: number; dy: number }, at: Point): Point {
  return placed.frame.toLocal({ x: at.x - state.dx, y: at.y - state.dy });
}

function* candidates(world: World, level: Level): Generator<Aim> {
  const rider = world.player;
  yield* terrainCandidates(level, rider);
  for (const [index, placed] of level.elements.entries()) {
    const state = world.elements[index]!;
    if (state.asleep > 0) continue;
    if (placed.element.holdsRope) {
      if (!state.touching) continue;
      const at = placed.position(state);
      yield { hook: index, onTerrain: false, x: 0, y: 0, at, score: 0, isHook: true };
      continue;
    }
    if (!placed.element.catchesRope) continue;
    yield* elementCandidates(placed, state, index);
  }
}

function* terrainCandidates(level: Level, rider: Point): Generator<Aim> {
  const left = rider.x - ROPE_RANGE;
  const right = rider.x + ROPE_RANGE;
  for (let x = Math.ceil(left / SAMPLE) * SAMPLE; x <= right; x += SAMPLE) {
    const ground = sampleGround(level, x);
    if (!ground) continue;
    yield terrainAim({ x, y: ground.y });
  }
  for (const lip of terrainLips(level)) {
    yield terrainAim(lip);
    for (let depth = SAMPLE; depth <= SIDE_DEPTH; depth += SAMPLE) {
      yield terrainAim({ x: lip.x, y: lip.y - depth });
    }
  }
}

function* elementCandidates(placed: PlacedElement, state: { dx: number; dy: number }, hook: number): Generator<Aim> {
  const { left, right, bottom, top } = placed.element.shape.bounds;
  const spots = [
    { x: left, y: top },
    { x: right, y: top },
    { x: left, y: bottom },
    { x: right, y: bottom },
    { x: (left + right) / 2, y: top },
    { x: (left + right) / 2, y: bottom },
    { x: left, y: (bottom + top) / 2 },
    { x: right, y: (bottom + top) / 2 },
  ];
  for (const spot of spots) {
    const world = placed.frame.toWorld(spot);
    const at = { x: world.x + state.dx, y: world.y + state.dy };
    yield { hook, onTerrain: false, x: spot.x, y: spot.y, at, score: 0, isHook: false };
  }
}

function terrainAim(at: Point): Aim {
  return { hook: null, onTerrain: true, x: at.x, y: at.y, at, score: 0, isHook: false };
}

function swingScore(rider: Point, aim: Aim): number {
  const rope = length(aim.at.x - rider.x, aim.at.y - rider.y);
  const heightAboveBottom = rider.y - (aim.at.y - rope);
  return heightAboveBottom + rope * 0.15 + (aim.isHook ? HOOK_BONUS : 0);
}

function better(aim: Aim, best: Aim): boolean {
  if (aim.score !== best.score) return aim.score > best.score;
  if (aim.at.x !== best.at.x) return aim.at.x < best.at.x;
  return aim.at.y < best.at.y;
}

function hookRange(level: Level, hook: number): number {
  const range = level.elements[hook]!.element.props.range;
  return typeof range === "number" ? range : ROPE_RANGE;
}

function insideTerrain(track: Track, x: number, y: number): boolean {
  const ground = sampleGround(track, x);
  return !!ground && y < ground.y - GRAZE;
}

function nearSurface(track: Track, at: Point): boolean {
  const ground = sampleGround(track, at.x);
  return !!ground && Math.abs(at.y - ground.y) <= GRAZE * 2;
}

function insideSolid(
  world: World,
  level: Level,
  x: number,
  y: number,
  ignore?: Pick<Aim, "hook" | "onTerrain"> | null,
): boolean {
  for (const [index, placed] of level.elements.entries()) {
    if (placed.body === "trigger" || !placed.element.catchesRope) continue;
    const state = world.elements[index]!;
    if (state.asleep > 0) continue;
    if (ignore && !ignore.onTerrain && ignore.hook === index) {
      const local = localCatch(placed, state, { x, y });
      const { left, right, bottom, top } = placed.element.shape.bounds;
      if (local.x >= left - GRAZE && local.x <= right + GRAZE && local.y >= bottom - GRAZE && local.y <= top + GRAZE) {
        continue;
      }
    }
    const local = placed.frame.toLocal({ x: x - state.dx, y: y - state.dy });
    const { left, right, bottom, top } = placed.element.shape.bounds;
    if (local.x > left + GRAZE && local.x < right - GRAZE && local.y > bottom + GRAZE && local.y < top - GRAZE) return true;
  }
  return false;
}

function corners(world: World, level: Level): Point[] {
  const found = terrainCorners(level);
  for (const [index, placed] of level.elements.entries()) {
    if (placed.body === "trigger" || !placed.element.catchesRope) continue;
    const state = world.elements[index]!;
    if (state.asleep > 0) continue;
    const { left, right, bottom, top } = placed.element.shape.bounds;
    for (const spot of [
      { x: left, y: top },
      { x: right, y: top },
      { x: left, y: bottom },
      { x: right, y: bottom },
    ]) {
      const worldSpot = placed.frame.toWorld(spot);
      found.push({ x: worldSpot.x + state.dx, y: worldSpot.y + state.dy });
    }
  }
  return found;
}

function nearPoint(at: Point, x: number, y: number): boolean {
  return length(at.x - x, at.y - y) <= 0.2;
}

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const span = dx * dx + dy * dy;
  const t = span === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / span));
  return length(point.x - (from.x + dx * t), point.y - (from.y + dy * t));
}

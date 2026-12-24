import type { Point } from "@skate2die/content";
import { type ElementData, Level, type LevelData } from "@skate2die/sim";
import { type Grid, tidy } from "../grid.ts";
import { addElement, changeElement, freeId, groundAt, removeElement } from "../level-edit.ts";
import type { Item } from "./item.ts";

const GROUND_MAGNET = 0.75;

export class ElementItem implements Item {
  readonly id: string;

  constructor(id: string) {
    this.id = id;
  }

  get key(): string {
    return `element:${this.id}`;
  }

  data(level: LevelData): ElementData {
    return level.elements.find(({ id }) => id === this.id)!;
  }

  exists(level: LevelData): boolean {
    return this.data(level) !== undefined;
  }

  position(level: LevelData): Point {
    const { x, y } = this.data(level);
    return { x, y };
  }

  snap(level: LevelData, to: Point, grid: Grid): Point {
    return snapToGround(level, to, grid);
  }

  moveTo(level: LevelData, { x, y }: Point): LevelData {
    return changeElement(level, this.id, (element) => ({ ...element, x, y }));
  }

  remove(level: LevelData): LevelData {
    return removeElement(level, this.id);
  }

  /** Puts the copy right next to the original, at the same height above the ground. */
  duplicate(level: LevelData): { level: LevelData; copy: Item } {
    const source = this.data(level);
    const { left, right } = new Level(level).elements.find(({ id }) => id === this.id)!.element.shape.bounds;
    const x = tidy(source.x + Math.ceil(right - left) + 1);
    const lift = source.y - (groundAt(level.terrain, source.x) ?? source.y);
    const ground = groundAt(level.terrain, x);
    const y = ground === null ? source.y : tidy(ground + lift);
    const copy = { ...source, id: freeId(level, source.type), x, y };
    return { level: addElement(level, copy), copy: new ElementItem(copy.id) };
  }
}

/** Snaps to the ground when it is close, otherwise to the grid. */
export function snapToGround(level: LevelData, to: Point, grid: Grid): Point {
  const x = grid.snap(to.x);
  const ground = groundAt(level.terrain, x);
  const isNear = ground !== null && Math.abs(ground - to.y) <= GROUND_MAGNET;
  return { x, y: isNear ? ground : grid.snap(to.y) };
}

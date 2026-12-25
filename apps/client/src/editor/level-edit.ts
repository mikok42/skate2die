import type { Point } from "@skate2die/content";
import {
  BEHAVIOURS,
  type BehaviourData,
  DEFAULT_TERRAIN_COLOUR,
  defaultsOf,
  type ElementData,
  ELEMENTS,
  LEVEL_FORMAT,
  type LevelData,
  sampleGround,
} from "@skate2die/sim";
import { tidy } from "./grid.ts";
import { pointsOf, type Terrain } from "./terrain-edit.ts";

const ON_GROUND = 0.01;

export function emptyLevel(): LevelData {
  return {
    format: LEVEL_FORMAT,
    id: "untitled",
    name: "Untitled",
    spawnX: 3,
    terrain: [{ colour: DEFAULT_TERRAIN_COLOUR, points: [{ x: 0, y: 2 }, { x: 40, y: 2 }] }],
    elements: [],
  };
}

/** A level id made from its name: "Górka Łukasza" becomes "gorka-lukasza". */
export function idFromName(name: string): string {
  const plain = name.toLowerCase().replaceAll("ł", "l").normalize("NFKD").replace(/\p{M}/gu, "");
  return plain.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "level";
}

export function groundAt(terrain: Terrain, x: number): number | null {
  const ground = sampleGround({ polylines: pointsOf(terrain) }, x);
  return ground ? tidy(ground.y) : null;
}

/** Changes the ground. Elements that stood on it still do. */
export function withTerrain(level: LevelData, terrain: Terrain): LevelData {
  const elements = level.elements.map((element) => {
    const before = groundAt(level.terrain, element.x);
    const after = groundAt(terrain, element.x);
    if (before === null || after === null || Math.abs(element.y - before) > ON_GROUND) return element;
    return { ...element, y: after };
  });
  return { ...level, terrain, elements };
}

export function newElement(level: LevelData, type: string, at: Point): ElementData {
  const props = defaultsOf(ELEMENTS.get(type).fields);
  return { id: freeId(level, type), type, ...at, props, behaviours: [] };
}

export function addElement(level: LevelData, element: ElementData): LevelData {
  return { ...level, elements: [...level.elements, element] };
}

export function changeElement(level: LevelData, id: string, change: (element: ElementData) => ElementData): LevelData {
  return { ...level, elements: level.elements.map((element) => (element.id === id ? change(element) : element)) };
}

export function removeElement(level: LevelData, id: string): LevelData {
  return { ...level, elements: level.elements.filter((element) => element.id !== id) };
}

export function newBehaviour(type: string): BehaviourData {
  return { type, props: defaultsOf(BEHAVIOURS.get(type).fields) };
}

export function freeId(level: LevelData, type: string): string {
  const taken = new Set(level.elements.map(({ id }) => id));
  let n = 1;
  while (taken.has(`${type}-${n}`)) n++;
  return `${type}-${n}`;
}

import { colourForIndex } from "@skate2die/sim";
import { describe, expect, it } from "vitest";
import {
  addSection,
  extendSection,
  findSegment,
  insertPoint,
  movePoint,
  removePoint,
  setSectionColour,
  type Terrain,
} from "./terrain-edit.ts";

const TERRAIN: Terrain = [
  { colour: colourForIndex(0), points: [{ x: 0, y: 1 }, { x: 5, y: 1 }, { x: 10, y: 3 }] },
  { colour: colourForIndex(1), points: [{ x: 14, y: 2 }, { x: 20, y: 2 }] },
];

describe("terrain edits", () => {
  it("keeps a moved point between its neighbours", () => {
    expect(movePoint(TERRAIN, { section: 0, index: 1 }, { x: 7, y: 4 })[0]!.points[1]).toEqual({ x: 7, y: 4 });
    expect(movePoint(TERRAIN, { section: 0, index: 1 }, { x: 50, y: 4 })[0]!.points[1]).toEqual({ x: 9.9, y: 4 });
    expect(movePoint(TERRAIN, { section: 0, index: 2 }, { x: 50, y: 4 })[0]!.points[2]).toEqual({ x: 14, y: 4 });
    expect(movePoint(TERRAIN, { section: 1, index: 0 }, { x: -9, y: 4 })[1]!.points[0]).toEqual({ x: 10, y: 4 });
  });

  it("inserts a point on the line under the pointer", () => {
    const place = findSegment(TERRAIN, { x: 7.5, y: 2.1 }, 0.2);
    expect(place).toEqual({ section: 0, index: 2 });
    expect(insertPoint(TERRAIN, place!, { x: 7.5, y: 2.1 })[0]!.points).toHaveLength(4);
    expect(findSegment(TERRAIN, { x: 7.5, y: 4 }, 0.2)).toBeNull();
  });

  it("removes a section with its second to last point", () => {
    expect(removePoint(TERRAIN, { section: 0, index: 1 })[0]!.points).toHaveLength(2);
    expect(removePoint(TERRAIN, { section: 1, index: 0 })).toEqual([TERRAIN[0]]);
  });

  it("adds a section in left to right order, drawn either way", () => {
    const added = addSection(TERRAIN, { x: 13, y: 0 }, { x: 11, y: 1 })!;
    expect(added.terrain[1]!.points).toEqual([{ x: 11, y: 1 }, { x: 13, y: 0 }]);
    expect(added.end).toEqual({ section: 1, index: 1 });
    expect(addSection(TERRAIN, { x: 9, y: 0 }, { x: 12, y: 0 })).toBeNull();
  });

  it("extends a section from either end, but not over the next one", () => {
    const right = extendSection(TERRAIN, { section: 1, index: 1 }, { x: 25, y: 0 })!;
    expect(right.terrain[1]!.points.at(-1)).toEqual({ x: 25, y: 0 });
    const left = extendSection(TERRAIN, { section: 0, index: 0 }, { x: -5, y: 0 })!;
    expect(left.terrain[0]!.points[0]).toEqual({ x: -5, y: 0 });
    expect(extendSection(TERRAIN, { section: 0, index: 2 }, { x: 15, y: 0 })).toBeNull();
    expect(extendSection(TERRAIN, { section: 0, index: 1 }, { x: 12, y: 0 })).toBeNull();
  });

  it("keeps every existing colour when a section is added on the left", () => {
    const added = addSection(TERRAIN, { x: -8, y: 1 }, { x: 0, y: 1 })!;
    expect(added.terrain.map((section) => section.colour)).toEqual([
      TERRAIN[0]!.colour,
      TERRAIN[0]!.colour,
      TERRAIN[1]!.colour,
    ]);
    expect(added.terrain[1]).toEqual(TERRAIN[0]);
    expect(added.terrain[2]).toEqual(TERRAIN[1]);
  });

  it("leaves colours alone when a point moves, a section is split by a point, or a section is removed", () => {
    expect(movePoint(TERRAIN, { section: 0, index: 1 }, { x: 6, y: 2 }).map((section) => section.colour)).toEqual([
      TERRAIN[0]!.colour,
      TERRAIN[1]!.colour,
    ]);
    expect(insertPoint(TERRAIN, { section: 0, index: 1 }, { x: 2, y: 1 }).map((section) => section.colour)).toEqual([
      TERRAIN[0]!.colour,
      TERRAIN[1]!.colour,
    ]);
    expect(removePoint(TERRAIN, { section: 1, index: 0 }).map((section) => section.colour)).toEqual([TERRAIN[0]!.colour]);
  });

  it("paints a chosen colour onto one section only", () => {
    const painted = setSectionColour(TERRAIN, 1, 0xd06a4f);
    expect(painted[0]!.colour).toBe(TERRAIN[0]!.colour);
    expect(painted[1]!.colour).toBe(0xd06a4f);
  });
});

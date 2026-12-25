import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LevelError, parseLevel, serializeLevel } from "../index.ts";

const VALID = {
  format: 1,
  id: "tiny",
  name: "Tiny",
  spawnX: 1,
  terrain: [
    [{ x: 0, y: 1 }, { x: 10, y: 1 }],
    [{ x: 14, y: 2 }, { x: 30, y: 2 }],
  ],
  elements: [
    { id: "a", type: "boost-pad", x: 5, y: 1, props: { power: 4 }, behaviours: [{ type: "patrol" }] },
    { id: "b", type: "crate", x: 20, y: 2 },
  ],
};

function issuesOf(json: unknown): readonly string[] {
  try {
    parseLevel(json);
  } catch (error) {
    if (error instanceof LevelError) return error.issues;
    throw error;
  }
  return [];
}

function withElement(change: object): unknown {
  return { ...VALID, elements: [{ ...VALID.elements[0], ...change }] };
}

describe("level validation", () => {
  it("accepts a valid level and fills in missing properties", () => {
    const [pad, crate] = parseLevel(VALID).elements;
    expect(pad!.props).toEqual({ width: 3, power: 4, direction: "right" });
    expect(pad!.behaviours[0]!.props).toEqual({ right: 4, up: 0, seconds: 3 });
    expect(crate!.behaviours).toEqual([]);
  });

  it.each<[string, unknown, string]>([
    ["not an object", [], "format"],
    ["another format version", { ...VALID, format: 3 }, "format"],
    ["a bad id", { ...VALID, id: "../evil" }, "id"],
    ["an empty name", { ...VALID, name: " " }, "name"],
    ["an unknown key", { ...VALID, script: "alert(1)" }, "level.script"],
    ["no ground", { ...VALID, terrain: [] }, "terrain"],
    ["a section with one point", { ...VALID, terrain: [[{ x: 0, y: 1 }]] }, "terrain[0]"],
    ["points out of order", { ...VALID, terrain: [[{ x: 0, y: 1 }, { x: 0, y: 2 }]] }, "terrain[0][1].x"],
    ["overlapping sections", { ...VALID, terrain: [VALID.terrain[0], VALID.terrain[0]] }, "terrain[1]"],
    ["a start above a gap", { ...VALID, spawnX: 12 }, "spawnX"],
    ["an unknown element", withElement({ type: "ufo", props: {} }), "elements[0].type"],
    ["an unknown property", withElement({ props: { colour: 1 } }), "elements[0].props.colour"],
    ["a property out of range", withElement({ props: { power: 900 } }), "elements[0].props.power"],
    ["a property of another type", withElement({ props: { power: "4" } }), "elements[0].props.power"],
    ["a choice that is not offered", withElement({ props: { direction: "up" } }), "elements[0].props.direction"],
    ["a position that is not a number", withElement({ x: null }), "elements[0].x"],
    ["an unknown behaviour", withElement({ behaviours: [{ type: "ufo" }] }), "elements[0].behaviours[0].type"],
    ["repeated ids", { ...VALID, elements: [VALID.elements[1], VALID.elements[1]] }, "elements[1].id"],
  ])("rejects %s", (_name, json, path) => {
    const issues = issuesOf(json);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(path);
    expect(issues[0]!.startsWith(`${path}:`)).toBe(true);
  });

  it("reports every problem at once", () => {
    expect(issuesOf({ ...VALID, name: "", spawnX: "1" })).toHaveLength(2);
  });

  it("survives saving and loading", () => {
    const level = parseLevel(VALID);
    expect(parseLevel(JSON.parse(serializeLevel(level)))).toEqual(level);
  });

  it("gives a format 1 level the colours it used to be drawn with", () => {
    const level = parseLevel(VALID);
    expect(level.format).toBe(2);
    expect(level.terrain.map((section) => section.colour)).toEqual([0x5f8f6a, 0x6d7380]);
    expect(level.terrain.map((section) => section.points)).toEqual(VALID.terrain);
  });

  it("gives a format 1 rooftop level the roof colours it used to be drawn with", () => {
    const level = parseLevel({ ...VALID, theme: "rooftops" });
    expect(level.theme).toBe("rooftops");
    expect(level.terrain.map((section) => section.colour)).toEqual([0x6d5a78, 0x8a5a4a]);
  });

  it("keeps the colour stored on each format 2 section", () => {
    const coloured = {
      ...VALID,
      format: 2,
      terrain: [
        { colour: 0xc9844a, points: VALID.terrain[0] },
        { colour: 0x4f7f9a, points: VALID.terrain[1] },
      ],
    };
    expect(parseLevel(coloured).terrain.map((section) => section.colour)).toEqual([0xc9844a, 0x4f7f9a]);
  });
});

describe("level files in the repo", () => {
  const dir = new URL("../../../content/src/levels/", import.meta.url);

  it.each(readdirSync(dir))("%s is valid, saved as the editor saves it, and named after its id", (file) => {
    const text = readFileSync(new URL(file, dir), "utf8");
    const level = parseLevel(JSON.parse(text));
    expect(serializeLevel(level)).toBe(text);
    expect(`${level.id}.json`).toBe(file);
  });
});

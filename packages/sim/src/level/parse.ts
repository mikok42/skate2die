import type { Point } from "@skate2die/content";
import { BEHAVIOURS } from "../behaviours/index.ts";
import { ELEMENTS } from "../elements/index.ts";
import type { AnyProps, Fields } from "../scripting/fields.ts";
import type { Registry } from "../scripting/registry.ts";
import type { ScriptClass } from "../scripting/script.ts";
import { sampleGround } from "../terrain.ts";
import { colourForIndex, isTerrainColour } from "./colours.ts";
import {
  type BehaviourData,
  type ElementData,
  LEVEL_FORMAT,
  LEVEL_FORMAT_MIN,
  LEVEL_ID,
  LEVEL_THEMES,
  type LevelData,
  type LevelTheme,
  type TerrainSection,
} from "./format.ts";

const MAX_X = 10_000;
const MIN_Y = -2;
const MAX_Y = 200;

type Json = Record<string, unknown>;

export class LevelError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid level:\n${issues.map((issue) => `- ${issue}`).join("\n")}`);
    this.name = "LevelError";
    this.issues = issues;
  }
}

/** Checks unknown JSON against the level format and fills in missing properties. Throws `LevelError` listing every problem. */
export function parseLevel(json: unknown): LevelData {
  return new LevelParser().parse(json);
}

/** Reads one level and collects problems instead of stopping at the first. */
class LevelParser {
  readonly #issues: string[] = [];

  parse(json: unknown): LevelData {
    const level = this.#object(json, "level");
    const format = level.format;
    if (format !== 1 && format !== LEVEL_FORMAT) {
      throw new LevelError([
        `format: this build reads versions ${LEVEL_FORMAT_MIN} to ${LEVEL_FORMAT}, the file has ${String(format)}`,
      ]);
    }
    this.#onlyKeys(level, ["format", "id", "name", "spawnX", "theme", "terrain", "elements"], "level");

    const theme = level.theme !== undefined ? this.#theme(level.theme) : undefined;
    const data: LevelData = {
      format: LEVEL_FORMAT,
      id: this.#levelId(level.id),
      name: this.#text(level.name, "name"),
      spawnX: this.#number(level.spawnX, "spawnX", -MAX_X, MAX_X),
      ...(theme !== undefined && { theme }),
      terrain: this.#terrain(level.terrain, theme),
      elements: this.#elements(level.elements),
    };
    this.#failOnIssues();

    if (!sampleGround({ polylines: data.terrain.map((section) => section.points) }, data.spawnX)) {
      this.#report("spawnX", "must be above ground");
    }
    this.#failOnIssues();
    return data;
  }

  #terrain(json: unknown, theme: LevelTheme | undefined): TerrainSection[] {
    const sections = this.#array(json, "terrain").map((section, i) => this.#section(section, `terrain[${i}]`, i, theme));
    if (sections.length === 0) this.#report("terrain", "needs at least one section");
    sections.forEach((section, i) => {
      const previousEnd = sections[i - 1]?.points.at(-1);
      if (previousEnd && section.points[0] && section.points[0].x < previousEnd.x) {
        this.#report(`terrain[${i}]`, "must start at or after the end of the section before it");
      }
    });
    return sections;
  }

  #section(json: unknown, path: string, index: number, theme: LevelTheme | undefined): TerrainSection {
    if (Array.isArray(json)) return { colour: colourForIndex(index, theme), points: this.#points(json, path) };
    const section = this.#object(json, path);
    this.#onlyKeys(section, ["colour", "points"], path);
    return { colour: this.#colour(section.colour, `${path}.colour`), points: this.#points(section.points, `${path}.points`) };
  }

  #points(json: unknown, path: string): Point[] {
    const points = this.#array(json, path).map((item, i) => {
      const point = this.#object(item, `${path}[${i}]`);
      this.#onlyKeys(point, ["x", "y"], `${path}[${i}]`);
      return this.#point(point, `${path}[${i}]`);
    });
    if (points.length < 2) this.#report(path, "needs at least two points");
    points.forEach((point, i) => {
      const previous = points[i - 1];
      if (previous && point.x <= previous.x) this.#report(`${path}[${i}].x`, "must be greater than in the point before it");
    });
    return points;
  }

  #colour(json: unknown, path: string): number {
    if (isTerrainColour(json)) return json;
    this.#report(path, "must be a colour from 0 to 16777215");
    return 0;
  }

  #elements(json: unknown): ElementData[] {
    const elements = this.#array(json, "elements").map((item, i) => this.#element(item, `elements[${i}]`));
    const seen = new Set<string>();
    elements.forEach(({ id }, i) => {
      if (seen.has(id)) this.#report(`elements[${i}].id`, `"${id}" is already taken`);
      seen.add(id);
    });
    return elements;
  }

  #element(json: unknown, path: string): ElementData {
    const element = this.#object(json, path);
    this.#onlyKeys(element, ["id", "type", "x", "y", "props", "behaviours"], path);
    const { type, props } = this.#script(element, ELEMENTS, path);
    const behaviours = this.#array(element.behaviours ?? [], `${path}.behaviours`);
    return {
      id: this.#text(element.id, `${path}.id`),
      type,
      ...this.#point(element, path),
      props,
      behaviours: behaviours.map((item, i) => this.#behaviour(item, `${path}.behaviours[${i}]`)),
    };
  }

  #behaviour(json: unknown, path: string): BehaviourData {
    const behaviour = this.#object(json, path);
    this.#onlyKeys(behaviour, ["type", "props"], path);
    return this.#script(behaviour, BEHAVIOURS, path);
  }

  #script<C extends ScriptClass>(json: Json, registry: Registry<C>, path: string): { type: string; props: AnyProps } {
    const type = this.#text(json.type, `${path}.type`);
    const scriptClass = registry.find(type);
    if (!scriptClass) {
      this.#report(`${path}.type`, `unknown type "${type}"`);
      return { type, props: {} };
    }
    return { type, props: this.#props(json.props ?? {}, scriptClass.fields, `${path}.props`) };
  }

  #props(json: unknown, fields: Fields, path: string): AnyProps {
    const given = this.#object(json, path);
    this.#onlyKeys(given, Object.keys(fields), path);
    const props: AnyProps = {};
    for (const [name, field] of Object.entries(fields)) {
      const value = given[name] ?? field.default;
      const problem = field.problemWith(value);
      if (problem) this.#report(`${path}.${name}`, problem);
      props[name] = value as AnyProps[string];
    }
    return props;
  }

  #point(json: Json, path: string): Point {
    return {
      x: this.#number(json.x, `${path}.x`, -MAX_X, MAX_X),
      y: this.#number(json.y, `${path}.y`, MIN_Y, MAX_Y),
    };
  }

  #levelId(json: unknown): string {
    const id = this.#text(json, "id");
    if (id && !LEVEL_ID.test(id)) this.#report("id", "may only have lowercase letters, digits and single dashes");
    return id;
  }

  #theme(json: unknown): LevelTheme {
    const theme = LEVEL_THEMES.find((known) => known === json);
    if (!theme) this.#report("theme", `must be one of: ${LEVEL_THEMES.join(", ")}`);
    return theme ?? LEVEL_THEMES[0];
  }

  #text(json: unknown, path: string): string {
    if (typeof json === "string" && json.trim() !== "") return json;
    this.#report(path, "must be a non-empty text");
    return "";
  }

  #number(json: unknown, path: string, min: number, max: number): number {
    if (typeof json === "number" && json >= min && json <= max) return json;
    this.#report(path, `must be a number between ${min} and ${max}`);
    return 0;
  }

  #array(json: unknown, path: string): unknown[] {
    if (Array.isArray(json)) return json;
    this.#report(path, "must be a list");
    return [];
  }

  #object(json: unknown, path: string): Json {
    if (typeof json === "object" && json !== null && !Array.isArray(json)) return json as Json;
    this.#report(path, "must be an object");
    return {};
  }

  #onlyKeys(json: Json, allowed: readonly string[], path: string): void {
    for (const key of Object.keys(json)) {
      if (!allowed.includes(key)) this.#report(`${path}.${key}`, "is not a known property");
    }
  }

  #report(path: string, problem: string): void {
    this.#issues.push(`${path}: ${problem}`);
  }

  #failOnIssues(): void {
    if (this.#issues.length > 0) throw new LevelError(this.#issues);
  }
}

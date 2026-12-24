import type { Track } from "@skate2die/content";
import type { LevelData } from "./format.ts";
import { parseLevel } from "./parse.ts";
import { PlacedElement } from "./placed-element.ts";

/** A level ready to ride. Never changes during a ride; everything that does is in `World`. */
export class Level implements Track {
  readonly data: LevelData;
  readonly elements: readonly PlacedElement[];

  /** `data` must come from `parseLevel`. */
  constructor(data: LevelData) {
    this.data = data;
    this.elements = data.elements.map((element) => new PlacedElement(element, this));
  }

  static parse(json: unknown): Level {
    return new Level(parseLevel(json));
  }

  get polylines(): Track["polylines"] {
    return this.data.terrain;
  }

  get spawnX(): number {
    return this.data.spawnX;
  }
}

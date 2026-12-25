import type { Track } from "@skate2die/content";
import { LEVEL_THEMES, type LevelData, type LevelTheme } from "./format.ts";
import { parseLevel } from "./parse.ts";
import { PlacedElement } from "./placed-element.ts";

/** A level ready to ride. Never changes during a ride; everything that does is in `World`. */
export class Level implements Track {
  readonly data: LevelData;
  readonly elements: readonly PlacedElement[];
  /** Whether anything but the ground can hold the rider up. */
  readonly hasPlatforms: boolean;

  /** `data` must come from `parseLevel`. */
  constructor(data: LevelData) {
    this.data = data;
    this.elements = data.elements.map((element) => new PlacedElement(element, this));
    this.hasPlatforms = this.elements.some(({ isPlatform }) => isPlatform);
  }

  static parse(json: unknown): Level {
    return new Level(parseLevel(json));
  }

  get polylines(): Track["polylines"] {
    return this.data.terrain.map((section) => section.points);
  }

  get spawnX(): number {
    return this.data.spawnX;
  }

  get theme(): LevelTheme {
    return this.data.theme ?? LEVEL_THEMES[0];
  }
}

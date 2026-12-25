import type { Point } from "@skate2die/content";
import type { AnyProps } from "../scripting/fields.ts";

/** Raise this when the shape of level files changes, and teach `parseLevel` to upgrade the older ones. */
export const LEVEL_FORMAT = 2;

/** Oldest level file this build still reads. */
export const LEVEL_FORMAT_MIN = 1;

/** A level id is also its file name. */
export const LEVEL_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** How a level looks. The first one is for levels that name none. */
export const LEVEL_THEMES = ["park", "rooftops"] as const;

export type LevelTheme = (typeof LEVEL_THEMES)[number];

export type BehaviourData = {
  readonly type: string;
  readonly props: AnyProps;
};

export type ElementData = {
  readonly id: string;
  readonly type: string;
  /** Bottom centre of the element, in metres. */
  readonly x: number;
  readonly y: number;
  readonly props: AnyProps;
  readonly behaviours: readonly BehaviourData[];
};

/** One stretch of ground. Colour stays with the section when other sections are added or removed. */
export type TerrainSection = {
  readonly colour: number;
  readonly points: readonly Point[];
};

export type LevelData = {
  readonly format: typeof LEVEL_FORMAT;
  readonly id: string;
  readonly name: string;
  readonly spawnX: number;
  readonly theme?: LevelTheme;
  /** Ground sections from left to right. A space between two sections is a gap. */
  readonly terrain: readonly TerrainSection[];
  readonly elements: readonly ElementData[];
};

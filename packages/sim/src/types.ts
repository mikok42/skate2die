import type { ElementState } from "./level/placed-element.ts";
import type { ScoreState } from "./scoring/combo.ts";
import type { ScoreModelId } from "./scoring/models.ts";

export type TrickId = "ollie" | "kickflip" | "grab";

export type PlayerState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  grounded: boolean;
  /** Id of the platform under the wheels. Empty on the ground and in the air. */
  standsOn: string;
  coyote: number;
  jumpBuffer: number;
  jumping: boolean;
  kickflip: number;
  grabTicks: number;
  grabbing: boolean;
  grabPose: number;
  crouch: number;
  popAnim: number;
  squash: number;
  ollieAge: number;
  popped: boolean;
  bail: number;
  facing: number;
  boardSpin: number;
  lastTrick: string;
  trickAge: number;
  combo: string;
};

export type RopeState = {
  /**
   * What the rope is tied to.
   * - null: free, or tied to terrain
   * - 0 or more: index of the caught element
   * Terrain catches use `onTerrain`.
   */
  hook: number | null;
  /** True when the rope is tied to terrain rather than an element. */
  onTerrain: boolean;
  /**
   * Catch point. Local to the element when `hook` is set, world coordinates for terrain.
   * A hook stores its origin.
   */
  x: number;
  y: number;
  /** Corner the rope is wrapped around, in world coordinates, or null. */
  wrapX: number | null;
  wrapY: number | null;
  /** How far from the catch the rider can get, along the rope. */
  length: number;
  /** Sideways speed the last swing gave the rider. Until touchdown, the air speed limit does not cut below it. */
  fling: number;
};

/** Everything that changes during a ride. Plain JSON, so it can be stored, sent and restored. */
export type World = {
  tick: number;
  seed: number;
  rng: number;
  player: PlayerState;
  /** Where the rider comes back after a crash. */
  respawnX: number;
  runTicks: number;
  started: boolean;
  finished: boolean;
  finishTicks: number;
  crashTicks: number;
  /** In the order of the level's elements. */
  elements: ElementState[];
  score: ScoreState;
  rope: RopeState;
};

export type { ScoreModelId };

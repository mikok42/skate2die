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
};

export type { ScoreModelId };

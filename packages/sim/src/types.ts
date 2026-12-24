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

export type World = {
  tick: number;
  seed: number;
  rng: number;
  player: PlayerState;
  checkpoint: number;
  runTicks: number;
  started: boolean;
  finished: boolean;
  finishTicks: number;
  crashTicks: number;
};

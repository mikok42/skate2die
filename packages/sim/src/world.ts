import { GREY_BOX_TRACK, RIDE_HEIGHT, type Track } from "@skate2die/content";
import { f } from "./math.ts";
import { sampleGround } from "./terrain.ts";
import type { PlayerState, World } from "./types.ts";

export function createPlayer(track: Track = GREY_BOX_TRACK): PlayerState {
  const ground = sampleGround(track, track.spawnX);
  const y = (ground?.y ?? 0) + RIDE_HEIGHT;
  return {
    x: f(track.spawnX),
    y: f(y),
    vx: 0,
    vy: 0,
    speed: 0,
    grounded: true,
    coyote: 0,
    jumpBuffer: 0,
    jumpHold: 0,
    jumping: false,
    jumpCut: false,
    kickflip: 0,
    grabTicks: 0,
    grabbing: false,
    grabPose: 0,
    crouch: 0,
    popAnim: 0,
    squash: 0,
    ollieAge: 0,
    popped: false,
    bail: 0,
    facing: 1,
    boardSpin: 0,
    lastTrick: "",
    trickAge: 0,
    combo: "",
  };
}

export function createWorld(seed = 1, track: Track = GREY_BOX_TRACK): World {
  const s = seed >>> 0 || 1;
  return {
    tick: 0,
    seed: s,
    rng: s,
    player: createPlayer(track),
  };
}

export function cloneWorld(world: World): World {
  return {
    tick: world.tick,
    seed: world.seed,
    rng: world.rng,
    player: { ...world.player },
  };
}

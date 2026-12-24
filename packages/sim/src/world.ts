import { GREY_BOX_TRACK, RIDE_HEIGHT, type Track } from "@skate2die/content";
import { f } from "./math.ts";
import { sampleGround } from "./terrain.ts";
import type { PlayerState, World } from "./types.ts";

export function createPlayer(track: Track = GREY_BOX_TRACK, spawnX = track.spawnX): PlayerState {
  const ground = sampleGround(track, spawnX);
  const y = (ground?.y ?? 0) + RIDE_HEIGHT;
  return {
    x: f(spawnX),
    y: f(y),
    vx: 0,
    vy: 0,
    speed: 0,
    grounded: true,
    coyote: 0,
    jumpBuffer: 0,
    jumping: false,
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
    checkpoint: 0,
    runTicks: 0,
    started: false,
    finished: false,
    finishTicks: 0,
    crashTicks: 0,
  };
}

export function cloneWorld(world: World): World {
  return {
    tick: world.tick,
    seed: world.seed,
    rng: world.rng,
    player: { ...world.player },
    checkpoint: world.checkpoint,
    runTicks: world.runTicks,
    started: world.started,
    finished: world.finished,
    finishTicks: world.finishTicks,
    crashTicks: world.crashTicks,
  };
}

export function respawnAtCheckpoint(world: World, track: Track = GREY_BOX_TRACK): void {
  const x = track.checkpoints[world.checkpoint] ?? track.spawnX;
  world.player = createPlayer(track, x);
  world.crashTicks = 0;
}

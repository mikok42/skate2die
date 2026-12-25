import { CRASH_TICKS, RIDE_HEIGHT } from "@skate2die/content";
import { GREY_BOX_LEVEL } from "./level/grey-box.ts";
import type { Level } from "./level/level.ts";
import { cloneElementState } from "./level/placed-element.ts";
import { f } from "./math.ts";
import { sampleGround } from "./terrain.ts";
import { cloneScore, createScore } from "./scoring/combo.ts";
import type { ScoreModelId } from "./scoring/models.ts";
import type { PlayerState, RopeState, World } from "./types.ts";

export function createPlayer(level: Level = GREY_BOX_LEVEL, spawnX = level.spawnX): PlayerState {
  const ground = sampleGround(level, spawnX);
  const y = (ground?.y ?? 0) + RIDE_HEIGHT;
  return {
    x: f(spawnX),
    y: f(y),
    vx: 0,
    vy: 0,
    speed: 0,
    grounded: true,
    standsOn: "",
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

export function createRope(): RopeState {
  return { hook: null, onTerrain: false, x: 0, y: 0, wrapX: null, wrapY: null, length: 0, fling: 0 };
}

export function createWorld(seed = 1, level: Level = GREY_BOX_LEVEL, model: ScoreModelId = "variety"): World {
  const s = seed >>> 0 || 1;
  return {
    tick: 0,
    seed: s,
    rng: s,
    player: createPlayer(level),
    respawnX: level.spawnX,
    runTicks: 0,
    started: false,
    finished: false,
    finishTicks: 0,
    crashTicks: 0,
    elements: level.elements.map((element) => element.initialState()),
    score: createScore(model),
    rope: createRope(),
  };
}

export function cloneWorld(world: World): World {
  return {
    tick: world.tick,
    seed: world.seed,
    rng: world.rng,
    player: { ...world.player },
    respawnX: world.respawnX,
    runTicks: world.runTicks,
    started: world.started,
    finished: world.finished,
    finishTicks: world.finishTicks,
    crashTicks: world.crashTicks,
    elements: world.elements.map(cloneElementState),
    score: cloneScore(world.score),
    rope: { ...world.rope },
  };
}

export function beginCrash(world: World): void {
  if (world.crashTicks > 0 || world.finished) return;
  world.crashTicks = CRASH_TICKS;
  world.player.bail = CRASH_TICKS;
  world.player.lastTrick = "CRASH";
  world.player.trickAge = 0;
  world.player.combo = "";
  world.player.speed = 0;
  world.player.vx = 0;
  world.player.vy = 0;
  world.rope = createRope();
}

export function respawnAtCheckpoint(world: World, level: Level = GREY_BOX_LEVEL): void {
  world.player = createPlayer(level, world.respawnX);
  world.crashTicks = 0;
}

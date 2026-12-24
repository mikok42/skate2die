import { afterEach, describe, expect, it, vi } from "vitest";
import { BouncyPad } from "../elements/bouncy-pad.ts";
import { Checkpoint } from "../elements/checkpoint.ts";
import { Crate } from "../elements/crate.ts";
import { ELEMENTS } from "../elements/index.ts";
import { createWorld, Level, stepWorld, type World } from "../index.ts";
import { flatLevel, hold } from "../testing.ts";
import type { AnyScript, HookContext, HookName } from "./script.ts";

const HOOKS: HookName[] = [
  "onContactStart",
  "onContact",
  "onContactEnd",
  "onCollision",
  "onTriggerEnter",
  "onTriggerExit",
];

/** Records which hooks a class receives, without repeating the ones that fire every tick. */
function recordHooks(prototype: AnyScript): HookName[] {
  const calls: HookName[] = [];
  for (const hook of HOOKS) {
    const original = prototype[hook];
    vi.spyOn(prototype, hook).mockImplementation(function (this: AnyScript, ctx: HookContext) {
      if (calls.at(-1) !== hook) calls.push(hook);
      original.call(this, ctx);
    });
  }
  return calls;
}

function rideUntil(level: Level, done: (world: World) => boolean, limit = 640): World {
  const world = createWorld(1, level);
  for (let i = 0; i < limit; i++) {
    if (done(world)) return world;
    stepWorld(world, hold({ accel: true }), level);
  }
  throw new Error(`Not done after ${limit} ticks, x=${world.player.x}`);
}

describe("element hooks", () => {
  afterEach(() => vi.restoreAllMocks());

  it("an obstacle gets contact and collision hooks", () => {
    const calls = recordHooks(Crate.prototype);
    const level = flatLevel({ type: "crate", x: 12 });
    rideUntil(level, (world) => world.crashTicks > 0 && !world.elements[0]!.touching);
    expect(calls).toEqual(["onContactStart", "onCollision", "onContact", "onContactEnd"]);
  });

  it("a trigger gets contact and trigger hooks", () => {
    const calls = recordHooks(Checkpoint.prototype);
    rideUntil(flatLevel({ type: "checkpoint", x: 12 }), (world) => world.player.x > 14);
    expect(calls).toEqual(["onContactStart", "onTriggerEnter", "onContact", "onContactEnd", "onTriggerExit"]);
  });

  it("a surface gets contact hooks only", () => {
    const calls = recordHooks(BouncyPad.prototype);
    rideUntil(flatLevel({ type: "bouncy-pad", x: 12 }), (world) => world.player.x > 14);
    expect(calls).toEqual(["onContactStart", "onContact", "onContactEnd"]);
  });

  it("onTick runs every tick, also while the rider is down", () => {
    const tick = vi.spyOn(Crate.prototype, "onTick");
    const level = flatLevel({ type: "crate", x: 12 });
    const world = rideUntil(level, (w) => w.crashTicks === 1);
    expect(tick).toHaveBeenCalledTimes(world.tick);
  });

  it("scripts cannot keep state outside the world", () => {
    const pad = ELEMENTS.create("bouncy-pad", { width: 2, strength: 10 });
    expect(() => Object.assign(pad, { wobble: 3 })).toThrow(TypeError);
    expect(() => Object.assign(pad.props, { width: 3 })).toThrow(TypeError);
  });
});

describe("elements", () => {
  it.each(["crate", "cone", "barrier"])("%s crashes the rider", (type) => {
    const world = rideUntil(flatLevel({ type, x: 12 }), (w) => w.crashTicks > 0);
    expect(world.player.x).toBeLessThan(12);
    expect(world.player.lastTrick).toBe("CRASH");
  });

  it("a checkpoint moves the respawn point, and only forwards", () => {
    const level = flatLevel({ type: "checkpoint", x: 14 }, { type: "checkpoint", x: 10 }, { type: "crate", x: 20 });
    const world = rideUntil(level, (w) => w.crashTicks === 1);
    expect(world.respawnX).toBe(14);
    stepWorld(world, hold({}), level);
    expect(world.player.x).toBe(14);
  });

  it("the finish line stops the run", () => {
    const world = rideUntil(flatLevel({ type: "finish-line", x: 12 }), (w) => w.finished);
    expect(world.finishTicks).toBe(world.runTicks);
    expect(world.player.x).toBeGreaterThanOrEqual(12);
  });

  it("a boost pad speeds the rider up in its direction", () => {
    const speedAfter = (props: Record<string, string>) =>
      rideUntil(flatLevel({ type: "boost-pad", x: 12, props }), (w) => w.elements[0]!.touching).player.speed;
    const plain = rideUntil(flatLevel(), (w) => w.player.x > 10).player.speed;
    expect(speedAfter({ direction: "right" })).toBeGreaterThan(plain + 5);
    expect(speedAfter({ direction: "left" })).toBeLessThan(plain - 5);
  });

  it("a boost pad follows the slope under it", () => {
    const { data } = flatLevel({ type: "boost-pad", x: 30, y: 6 });
    const hill = [[{ x: 0, y: 1 }, { x: 20, y: 1 }, { x: 40, y: 11 }, { x: 80, y: 11 }]];
    const level = Level.parse({ ...data, terrain: hill });
    const world = createWorld(1, level);
    world.player.x = 24;
    world.player.speed = 14;
    let before = 0;
    while (!world.elements[0]!.touching && world.player.x < 40) {
      before = world.player.speed;
      stepWorld(world, hold({ accel: true }), level);
    }
    expect(world.elements[0]!.touching).toBe(true);
    expect(world.player.x).toBeLessThan(30);
    expect(world.player.speed).toBeGreaterThan(before + 3);
  });

  it("a bouncy pad throws the rider higher than an ollie", () => {
    const level = flatLevel({ type: "bouncy-pad", x: 12 });
    const world = rideUntil(level, (w) => w.elements[0]!.touching);
    expect(world.elements[0]!.own.wobble).toBeGreaterThan(0);
    let peak = 0;
    for (let i = 0; i < 64; i++) {
      stepWorld(world, hold({}), level);
      peak = Math.max(peak, world.player.y);
    }
    expect(peak).toBeGreaterThan(4);
    expect(world.elements[0]!.own.wobble).toBe(0);
  });
});

describe("behaviours", () => {
  it("work on any element, after the element's own hooks", () => {
    const level = flatLevel({
      type: "checkpoint",
      x: 12,
      behaviours: [{ type: "launch-on-contact", props: { strength: 9 } }],
    });
    const world = rideUntil(level, (w) => w.elements[0]!.touching);
    expect(world.respawnX).toBe(12);
    expect(world.player.grounded).toBe(false);
    expect(world.player.vy).toBe(9);
  });

  it("boost on contact pushes by the given power", () => {
    const at = (behaviours: { type: string; props: Record<string, number> }[]) =>
      rideUntil(flatLevel({ type: "checkpoint", x: 12, behaviours }), (w) => w.elements[0]!.touching).player.speed;
    expect(at([{ type: "boost-on-contact", props: { power: 4 } }])).toBeCloseTo(at([]) + 4, 4);
  });

  it("vanish on contact hides a crate, then brings it back", () => {
    const level = flatLevel({
      type: "crate",
      x: 12,
      behaviours: [{ type: "vanish-on-contact", props: { seconds: 2 } }],
    });
    const world = rideUntil(level, (w) => w.crashTicks > 0);
    expect(world.elements[0]!.asleep).toBe(128);
    for (let i = 0; i < 128; i++) stepWorld(world, hold({}), level);
    expect(world.elements[0]!.asleep).toBe(0);
    for (let i = 0; i < 640 && world.crashTicks === 0; i++) stepWorld(world, hold({ accel: true }), level);
    expect(world.crashTicks).toBeGreaterThan(0);
  });

  it("patrol moves what the rider can hit", () => {
    const level = flatLevel({
      type: "crate",
      x: 30,
      behaviours: [{ type: "patrol", props: { right: -28, seconds: 2 } }],
    });
    const world = createWorld(1, level);
    for (let i = 0; i < 64 && world.crashTicks === 0; i++) stepWorld(world, hold({}), level);
    expect(world.crashTicks).toBeGreaterThan(0);
    expect(world.player.x).toBeLessThan(3);
  });
});

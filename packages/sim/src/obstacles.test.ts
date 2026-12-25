import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { cloneWorld, createWorld, hashWorld, Level, stepWorld, type World } from "./index.ts";
import { flatLevel, hold } from "./testing.ts";

function ride(level: Level, input: Input | ((world: World) => Input), ticks: number, world = createWorld(1, level)): World {
  for (let i = 0; i < ticks; i++) stepWorld(world, typeof input === "function" ? input(world) : input, level);
  return world;
}

function crashedDuring(level: Level, input: Input, ticks: number, world = createWorld(1, level)): boolean {
  let crashed = false;
  for (let i = 0; i < ticks; i++) {
    stepWorld(world, input, level);
    crashed ||= world.crashTicks > 0;
  }
  return crashed;
}

function gapLevel(elements: Parameters<typeof flatLevel>): Level {
  const { data } = flatLevel(...elements);
  return Level.parse({
    ...data,
    terrain: [
      [{ x: 0, y: 1 }, { x: 20, y: 1 }],
      [{ x: 32, y: 1 }, { x: 80, y: 1 }],
    ],
  });
}

describe("moving platform", () => {
  it("carries a rider who stands on it", () => {
    const level = flatLevel({ type: "moving-platform", x: 12, y: 0.65, props: { width: 8, right: 6, seconds: 10 } });
    const world = createWorld(1, level);
    for (let i = 0; i < 250 && world.player.standsOn !== "element-0"; i++) stepWorld(world, hold({ accel: true }), level);
    expect(world.player.standsOn).toBe("element-0");
    const before = world.player.x;
    ride(level, hold({}), 40, world);
    expect(world.player.x).toBeGreaterThan(before + 0.4);
    expect(world.crashTicks).toBe(0);
  });

  it("lets a rider cross a gap and keeps going when the deck is still", () => {
    const moving = gapLevel([{ type: "moving-platform", x: 22, y: 0.65, props: { width: 14, right: 10, seconds: 6 } }]);
    const world = createWorld(1, moving);
    world.player.x = 16;
    world.player.speed = 6;
    let boarded = false;
    for (let i = 0; i < 400 && world.player.x < 34; i++) {
      stepWorld(world, world.player.standsOn ? hold({}) : hold({ accel: true }), moving);
      boarded ||= world.player.standsOn !== "";
      if (world.crashTicks > 0) break;
    }
    expect(boarded).toBe(true);
    expect(world.crashTicks).toBe(0);
    expect(world.player.x).toBeGreaterThan(32);

    const still = gapLevel([{ type: "moving-platform", x: 26, y: 0.65, props: { width: 14, right: 0, seconds: 5 } }]);
    const rolling = createWorld(1, still);
    rolling.player.x = 16;
    rolling.player.speed = 8;
    for (let i = 0; i < 200 && rolling.player.x < 34; i++) {
      stepWorld(rolling, hold({ accel: true }), still);
      if (rolling.crashTicks > 0) break;
    }
    expect(rolling.crashTicks).toBe(0);
    expect(rolling.player.x).toBeGreaterThan(32);
  });
});

describe("crumbling plank", () => {
  it("holds for a moment, then drops the rider and comes back", () => {
    const level = gapLevel([{ type: "crumbling-plank", x: 26, y: 0.72, props: { width: 12, holds: 0.3, returns: 1 } }]);
    const world = createWorld(1, level);
    world.player.x = 18;
    world.player.speed = 10;
    let stood = false;
    for (let i = 0; i < 80; i++) {
      stepWorld(world, hold({ accel: true }), level);
      stood ||= world.player.standsOn === "element-0";
    }
    expect(stood).toBe(true);
    for (let i = 0; i < 80 && world.crashTicks === 0; i++) stepWorld(world, hold({}), level);
    expect(world.crashTicks).toBeGreaterThan(0);
    for (let i = 0; i < 200; i++) stepWorld(world, hold({}), level);
    expect(world.elements[0]!.asleep).toBe(0);
    expect(world.elements[0]!.loose).toBe(false);
  });
});

describe("wrecking ball", () => {
  it("crashes a rider who meets it and misses one who waits", () => {
    const level = flatLevel({ type: "wrecking-ball", x: 16, props: { seconds: 2, swing: 70 } });
    expect(crashedDuring(level, hold({ accel: true }), 280)).toBe(true);

    const waiting = createWorld(1, level);
    waiting.player.x = 4;
    for (let i = 0; i < 40; i++) stepWorld(waiting, hold({}), level);
    let crashed = false;
    for (let i = 0; i < 180 && waiting.player.x < 20; i++) {
      stepWorld(waiting, hold({ accel: true }), level);
      crashed ||= waiting.crashTicks > 0;
    }
    expect(crashed).toBe(false);
    expect(waiting.player.x).toBeGreaterThan(16);
  });
});

describe("low bar", () => {
  it("crashes a standing rider and lets a crouching one through", () => {
    const level = flatLevel({ type: "low-bar", x: 14 });
    expect(crashedDuring(level, hold({ accel: true }), 220)).toBe(true);

    const ducked = createWorld(1, level);
    for (let i = 0; i < 20; i++) stepWorld(ducked, hold({ grab: true }), level);
    for (let i = 0; i < 240; i++) stepWorld(ducked, hold({ accel: true, grab: true }), level);
    expect(ducked.crashTicks).toBe(0);
    expect(ducked.player.x).toBeGreaterThan(15);
  });
});

describe("fan", () => {
  it("lifts a rider who is falling through an updraft", () => {
    const level = gapLevel([{ type: "fan", x: 26, y: 0, props: { width: 10, height: 10, wind: 16, direction: "up" } }]);
    const world = createWorld(1, level);
    world.player.x = 22;
    world.player.y = 4;
    world.player.grounded = false;
    world.player.vy = -2;
    let peak = world.player.y;
    for (let i = 0; i < 50; i++) {
      stepWorld(world, hold({}), level);
      peak = Math.max(peak, world.player.y);
    }
    expect(peak).toBeGreaterThan(4.4);
  });

  it("pushes a standing rider sideways and less when they crouch", () => {
    const level = flatLevel({ type: "fan", x: 12, props: { width: 10, height: 4, wind: 12, direction: "left" } });
    const pushed = (grab: boolean) => {
      const world = createWorld(1, level);
      world.player.x = 12;
      world.player.speed = 6;
      for (let i = 0; i < 30; i++) stepWorld(world, hold({ grab }), level);
      return world.player.speed;
    };
    expect(pushed(false)).toBeLessThan(pushed(true) - 0.4);
  });
});

describe("new obstacles in the world state", () => {
  it("rides the same way after a JSON restore", () => {
    const level = flatLevel(
      { type: "moving-platform", x: 10, props: { right: 4, seconds: 2 } },
      { type: "fan", x: 20, props: { direction: "right", wind: 8 } },
      { type: "wrecking-ball", x: 36 },
      { type: "low-bar", x: 48 },
    );
    const world = ride(level, (w) => hold({ accel: true, grab: w.player.x > 44 }), 80);
    const snapshot = JSON.stringify(world);
    const future = Array.from({ length: 120 }, () => {
      stepWorld(world, hold({ accel: true }), level);
      return hashWorld(world);
    });
    const restored = JSON.parse(snapshot) as World;
    const again = Array.from({ length: 120 }, () => {
      stepWorld(restored, hold({ accel: true }), level);
      return hashWorld(restored);
    });
    expect(again).toEqual(future);
    expect(cloneWorld(restored).elements[0]!.vx).toBe(restored.elements[0]!.vx);
  });
});

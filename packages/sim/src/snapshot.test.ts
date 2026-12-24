import { describe, expect, it } from "vitest";
import { cloneWorld, createWorld, hashWorld, stepWorld, type World } from "./index.ts";
import { flatLevel, hold } from "./testing.ts";

const LEVEL = flatLevel(
  { type: "boost-pad", x: 10 },
  { type: "bouncy-pad", x: 16, behaviours: [{ type: "vanish-on-contact", props: { seconds: 1 } }] },
  { type: "checkpoint", x: 30, behaviours: [{ type: "boost-on-contact", props: { power: -3 } }] },
  { type: "crate", x: 50, behaviours: [{ type: "patrol", props: { right: 6, up: 1, seconds: 1.5 } }] },
  { type: "cone", x: 60, behaviours: [{ type: "launch-on-contact", props: {} }] },
);

function ride(world: World, ticks: number): string[] {
  return Array.from({ length: ticks }, () => {
    stepWorld(world, hold({ accel: true, jump: world.tick % 90 === 0, jumpPressed: world.tick % 90 === 0 }), LEVEL);
    return hashWorld(world);
  });
}

describe("world with scripted elements", () => {
  it("rides the same way twice", () => {
    const first = ride(createWorld(5, LEVEL), 900);
    expect(ride(createWorld(5, LEVEL), 900)).toEqual(first);
    expect(new Set(first).size).toBe(first.length);
  });

  it.each([40, 120, 205, 333, 480])("restored from JSON at tick %i, continues the same ride", (tick) => {
    const world = createWorld(5, LEVEL);
    ride(world, tick);
    const snapshot = JSON.stringify(world);
    const future = ride(world, 400);

    const restored = JSON.parse(snapshot) as World;
    expect(restored).toEqual(JSON.parse(JSON.stringify(cloneWorld(restored))));
    expect(ride(restored, 400)).toEqual(future);
  });

  it("stepping a clone leaves the original alone", () => {
    const world = createWorld(5, LEVEL);
    ride(world, 100);
    const before = JSON.stringify(world);
    ride(cloneWorld(world), 300);
    expect(JSON.stringify(world)).toBe(before);
  });

  it("the hash covers element state", () => {
    const world = createWorld(5, LEVEL);
    const other = cloneWorld(world);
    other.elements[3]!.behaviours[0]!.age = 7;
    expect(hashWorld(other)).not.toBe(hashWorld(world));
  });

  it("the hash covers score state", () => {
    const world = createWorld(5, LEVEL);
    const other = cloneWorld(world);
    other.score.total = 12;
    expect(hashWorld(other)).not.toBe(hashWorld(world));
  });
});

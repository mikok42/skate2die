import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import ride from "./rooftop-ride.json" with { type: "json" };
import { createWorld, ROOFTOP_LEVEL, sampleGround, stepWorld, trackBounds, type World } from "./index.ts";
import { prngNext } from "./prng.ts";

const FLAGS = [
  "accel",
  "reverse",
  "brake",
  "jump",
  "jumpPressed",
  "grab",
  "keyAccel",
  "pop",
  "rope",
] as const;

function unpack(packed: readonly (readonly [number, string])[]): Input[] {
  return packed.flatMap(([count, flags]) => {
    const on = new Set(flags.split(",").filter(Boolean));
    const input = { ...EMPTY_INPUT };
    for (const flag of FLAGS) input[flag] = on.has(flag);
    return Array.from({ length: count }, () => input);
  });
}

function outside(world: World): boolean {
  const { minX, maxX } = trackBounds(ROOFTOP_LEVEL);
  const { x, y } = world.player;
  return x < minX - 0.01 || x > maxX + 0.01 || y < -4.01;
}

describe("rooftop run", () => {
  it("replays a clean ride from start to finish", () => {
    const world = createWorld(1, ROOFTOP_LEVEL);
    let crashes = 0;
    for (const input of unpack(ride as [number, string][])) {
      const down = world.crashTicks > 0;
      stepWorld(world, input, ROOFTOP_LEVEL);
      if (!down && world.crashTicks > 0) crashes += 1;
    }
    expect(crashes).toBe(0);
    expect(world.finished).toBe(true);
    expect(world.finishTicks).toBe(2922);
    expect(world.player.x).toBeGreaterThan(744);
  });

  it("never leaves a rider outside the map, even in wild rides", () => {
    const starts = [3, 44, 110, 194, 300, 434, 548, 628, 720];
    let rides = 0;
    for (const start of starts) {
      for (const seed of [3, 17, 99, 404, 8008, 2026]) {
        const world = createWorld(seed, ROOFTOP_LEVEL);
        world.player.x = start;
        world.respawnX = start;
        let rng = seed * 17 + start;
        let held: Input = { ...EMPTY_INPUT, accel: true };
        let left = 0;
        let stuck = 0;
        let furthest = start;
        for (let tick = 0; tick < 64 * 25; tick++) {
          if (left <= 0) {
            const next = prngNext(rng);
            rng = next.state;
            const roll = next.value;
            held = {
              ...EMPTY_INPUT,
              accel: roll < 0.7,
              brake: roll >= 0.7 && roll < 0.78,
              reverse: roll >= 0.78 && roll < 0.84,
              grab: roll >= 0.84 && roll < 0.92,
              jump: roll >= 0.92,
              jumpPressed: roll >= 0.92,
              pop: roll >= 0.96,
            };
            left = 4 + Math.floor(roll * 18);
          }
          left -= 1;
          stepWorld(world, held, ROOFTOP_LEVEL);
          expect(outside(world), `seed ${seed} from ${start} at tick ${tick}`).toBe(false);
          if (world.player.x > furthest + 0.4) {
            furthest = world.player.x;
            stuck = 0;
          } else if (world.crashTicks === 0 && world.player.grounded && held.accel && Math.abs(world.player.speed) < 0.2) {
            stuck += 1;
          } else stuck = 0;
          expect(stuck, `stuck at ${world.player.x.toFixed(1)}`).toBeLessThan(64 * 8);
        }
        rides += 1;
      }
    }
    expect(rides).toBe(54);
  }, 20_000);

  it("has ground under every checkpoint and a finish past the last gap", () => {
    for (const element of ROOFTOP_LEVEL.elements) {
      if (element.type !== "checkpoint" && element.type !== "finish-line") continue;
      expect(sampleGround(ROOFTOP_LEVEL, element.frame.x), element.id).not.toBeNull();
    }
    expect(ROOFTOP_LEVEL.elements.some(({ type }) => type === "grapple-hook")).toBe(true);
  });
});

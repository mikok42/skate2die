import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { createWorld, hashWorld, stepWorld } from "./index.ts";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function scriptedInput(tick: number): Input {
  return {
    accel: tick < 220,
    reverse: false,
    brake: tick >= 400 && tick < 430,
    jump: tick >= 180 && tick < 190,
    jumpPressed: tick === 180,
    up: tick >= 184 && tick < 190,
    upPressed: tick === 184,
    grab: tick >= 188 && tick < 198,
    pop: tick === 180,
  };
}

function run(seed: number): string {
  const world = createWorld(seed);
  for (let i = 0; i < 480; i++) {
    stepWorld(world, scriptedInput(i));
  }
  return hashWorld(world);
}

describe("determinism", () => {
  it("same seed and inputs produce the same state hash", () => {
    const a = run(42);
    const b = run(42);
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{8}$/);
  });

  it("idle world still hashes stably", () => {
    const a = createWorld(7);
    const b = createWorld(7);
    for (let i = 0; i < 64; i++) {
      stepWorld(a, EMPTY_INPUT);
      stepWorld(b, EMPTY_INPUT);
    }
    expect(hashWorld(a)).toBe(hashWorld(b));
  });

  it("simulation sources do not call Date.now or Math.random", () => {
    const dir = fileURLToPath(new URL(".", import.meta.url));
    const files = ["step.ts", "world.ts", "hash.ts", "prng.ts", "terrain.ts", "math.ts", "index.ts"];
    for (const file of files) {
      const src = readFileSync(`${dir}${file}`, "utf8");
      expect(src, file).not.toMatch(/Date\.now|Math\.random|performance\.now/);
    }
  });
});

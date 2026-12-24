import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { createWorld, hashWorld, stepWorld } from "./index.ts";
import { readdirSync, readFileSync } from "node:fs";

function scriptedInput(tick: number): Input {
  return {
    ...EMPTY_INPUT,
    accel: tick < 220,
    brake: tick >= 400 && tick < 430,
    jump: tick >= 180 && tick < 190,
    jumpPressed: tick === 180,
    up: tick >= 184 && tick < 190,
    upPressed: tick === 184,
    grab: tick >= 188 && tick < 198,
    grabPressed: tick === 188,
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

  it("simulation sources stay away from clocks, unseeded randomness, imprecise maths and the browser", () => {
    const dir = new URL(".", import.meta.url);
    const sources = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter(
      (file) => file.endsWith(".ts") && !file.endsWith(".test.ts"),
    );
    expect(sources).toContain("elements/crate.ts");
    for (const file of sources) {
      const code = readFileSync(new URL(file, dir), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
      expect(code, file).not.toMatch(/\bDate\b|\bperformance\b|\bdocument\b|\bwindow\b|pixi/);
      expect(code, file).not.toMatch(/Math\.(random|sin|cos|tan|asin|acos|atan2?|exp|log|pow|hypot)\b/);
    }
  });
});

import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { createWorld, stepWorld } from "./index.ts";

function hold(partial: Partial<Input>): Input {
  return { ...EMPTY_INPUT, ...partial };
}

describe("grey-box run", () => {
  it("can ride from spawn, ollie the gap, and reach the finish flat", () => {
    const world = createWorld(1);
    let jumped = false;
    for (let i = 0; i < 64 * 18; i++) {
      const x = world.player.x;
      const nearRamp = x > 62 && x < 68 && world.player.grounded && !jumped;
      const input = hold({
        accel: true,
        jump: nearRamp,
        jumpPressed: nearRamp,
      });
      if (nearRamp) jumped = true;
      stepWorld(world, input);
      if (world.player.y < -8) break;
    }
    expect(world.player.y).toBeGreaterThan(0);
    expect(world.player.x).toBeGreaterThan(90);
    expect(world.player.bail).toBe(0);
  });
});

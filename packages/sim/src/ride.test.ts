import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { createWorld, playerSpeed, sampleGround, stepWorld } from "./index.ts";
import { GREY_BOX_TRACK } from "@skate2die/content";

function hold(partial: Partial<Input>): Input {
  return { ...EMPTY_INPUT, ...partial };
}

describe("ride", () => {
  it("accelerates along the grey-box track", () => {
    const world = createWorld(1);
    const startX = world.player.x;
    for (let i = 0; i < 180; i++) {
      stepWorld(world, hold({ accel: true }));
    }
    expect(world.player.x).toBeGreaterThan(startX + 8);
    expect(playerSpeed(world)).toBeGreaterThan(4);
  });

  it("ollie leaves the ground", () => {
    const world = createWorld(1);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({ accel: true }));
    const y0 = world.player.y;
    stepWorld(world, hold({ accel: true, jump: true, jumpPressed: true }));
    for (let i = 0; i < 8; i++) stepWorld(world, hold({ accel: true, jump: true }));
    expect(world.player.grounded).toBe(false);
    expect(world.player.y).toBeGreaterThan(y0 + 0.3);
    expect(world.player.combo).toContain("OLLIE");
  });

  it("tap and hold Space reach the same ollie height", () => {
    function peak(holdTicks: number): number {
      const world = createWorld(1);
      for (let i = 0; i < 20; i++) stepWorld(world, hold({ accel: true }));
      let maxY = world.player.y;
      stepWorld(world, hold({ accel: true, jump: true, jumpPressed: true }));
      maxY = Math.max(maxY, world.player.y);
      for (let i = 0; i < 80; i++) {
        stepWorld(world, hold({ accel: true, jump: i < holdTicks }));
        if (world.player.y > maxY) maxY = world.player.y;
        if (world.player.grounded && i > 2) break;
      }
      return maxY;
    }
    expect(peak(0)).toBeGreaterThan(5.5);
    expect(peak(14)).toBeCloseTo(peak(0), 5);
  });

  it("kickflip starts in the air only with Space plus Arrow Up", () => {
    const world = createWorld(1);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({ accel: true }));
    stepWorld(world, hold({ jump: true, jumpPressed: true }));
    stepWorld(world, hold({ jump: true }));
    expect(world.player.kickflip).toBe(0);
    stepWorld(world, hold({ jump: true, up: true, upPressed: true }));
    expect(world.player.kickflip).toBeGreaterThan(0);
    expect(world.player.combo).toContain("KICKFLIP");
  });

  it("Arrow Up alone in the air does not start a kickflip", () => {
    const world = createWorld(1);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({ accel: true }));
    stepWorld(world, hold({ jump: true, jumpPressed: true }));
    stepWorld(world, hold({ up: true, upPressed: true }));
    expect(world.player.kickflip).toBe(0);
  });

  it("Arrow Down in the air grabs while held", () => {
    const world = createWorld(1);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({ accel: true }));
    stepWorld(world, hold({ jump: true, jumpPressed: true }));
    stepWorld(world, hold({ grab: true }));
    expect(world.player.grabbing).toBe(true);
    expect(world.player.combo).toContain("GRAB");
    stepWorld(world, hold({}));
    expect(world.player.grabbing).toBe(false);
  });

  it("Arrow Down on the ground crouches and does not grab", () => {
    const world = createWorld(1);
    for (let i = 0; i < 8; i++) stepWorld(world, hold({ grab: true }));
    expect(world.player.grabbing).toBe(false);
    expect(world.player.grounded).toBe(true);
    expect(world.player.crouch).toBeGreaterThan(0.5);
  });

  it("pop ollie jumps higher than a normal ollie", () => {
    const normal = createWorld(1);
    const popped = createWorld(1);
    for (let i = 0; i < 20; i++) {
      stepWorld(normal, hold({ accel: true }));
      stepWorld(popped, hold({ accel: true }));
    }
    stepWorld(normal, hold({ jump: true, jumpPressed: true }));
    stepWorld(popped, hold({ jump: true, jumpPressed: true, pop: true }));
    for (let i = 0; i < 10; i++) {
      stepWorld(normal, hold({ jump: true }));
      stepWorld(popped, hold({ jump: true }));
    }
    expect(popped.player.y).toBeGreaterThan(normal.player.y + 0.15);
    expect(popped.player.popped).toBe(true);
  });

  it("crouch-timed pop still beats a normal ollie after a short tap", () => {
    function peak(pop: boolean): number {
      const world = createWorld(1);
      for (let i = 0; i < 20; i++) stepWorld(world, hold({ accel: true }));
      let maxY = world.player.y;
      stepWorld(world, hold({ accel: true, jump: true, jumpPressed: true, pop }));
      for (let i = 0; i < 80; i++) {
        stepWorld(world, hold({ accel: true }));
        if (world.player.y > maxY) maxY = world.player.y;
        if (world.player.grounded && i > 2) break;
      }
      return maxY;
    }
    expect(peak(true)).toBeGreaterThan(peak(false) + 0.2);
  });

  it("landing starts a squash timer", () => {
    const world = createWorld(1);
    for (let i = 0; i < 20; i++) stepWorld(world, hold({ accel: true }));
    stepWorld(world, hold({ jump: true, jumpPressed: true }));
    for (let i = 0; i < 80; i++) {
      stepWorld(world, hold({}));
      if (world.player.grounded && world.player.squash > 0) break;
    }
    expect(world.player.squash).toBeGreaterThan(0);
  });

  it("track has a gap with no ground", () => {
    expect(sampleGround(GREY_BOX_TRACK, 73)).toBeNull();
    expect(sampleGround(GREY_BOX_TRACK, 116)).toBeNull();
    expect(sampleGround(GREY_BOX_TRACK, 10)).not.toBeNull();
    expect(sampleGround(GREY_BOX_TRACK, 127)).not.toBeNull();
  });
});

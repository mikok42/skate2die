import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { createWorld, GREY_BOX_LEVEL, playerSpeed, sampleGround, stepWorld } from "./index.ts";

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

  it("Arrow Up alone in the air starts a kickflip", () => {
    const world = createWorld(1);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({ accel: true }));
    stepWorld(world, hold({ jump: true, jumpPressed: true }));
    stepWorld(world, hold({ up: true, upPressed: true }));
    expect(world.player.kickflip).toBeGreaterThan(0);
    expect(world.score.channels.roll.id).toBe("kickflip");
  });

  it("Arrow Down in the air grabs while held", () => {
    const world = createWorld(1);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({ accel: true }));
    stepWorld(world, hold({ jump: true, jumpPressed: true }));
    stepWorld(world, hold({ grab: true, grabPressed: true }));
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

  it("builds speed gradually instead of snapping to top speed", () => {
    const world = createWorld(1);
    for (let i = 0; i < 20; i++) stepWorld(world, hold({ accel: true }));
    const early = world.player.speed;
    for (let i = 0; i < 160; i++) stepWorld(world, hold({ accel: true }));
    expect(early).toBeGreaterThan(0.6);
    expect(early).toBeLessThan(6);
    expect(world.player.speed).toBeGreaterThan(early + 4);
  });

  it("coasting keeps momentum and only slows from friction and drag", () => {
    const world = createWorld(1);
    for (let i = 0; i < 140; i++) stepWorld(world, hold({ accel: true }));
    const before = world.player.speed;
    for (let i = 0; i < 24; i++) stepWorld(world, hold({}));
    expect(world.player.speed).toBeGreaterThan(before * 0.7);
    expect(world.player.speed).toBeLessThan(before);
    expect(world.player.x).toBeGreaterThan(20);
  });

  it("A or Left pushes backward from a stop and flips facing", () => {
    const world = createWorld(1);
    const startX = world.player.x;
    for (let i = 0; i < 40; i++) stepWorld(world, hold({ reverse: true }));
    expect(world.player.x).toBeLessThan(startX - 1);
    expect(world.player.x).toBeGreaterThan(0);
    expect(world.player.speed).toBeLessThan(-2);
    expect(world.player.facing).toBe(-1);
  });

  it("pushing the other way brakes before riding backward", () => {
    const world = createWorld(1);
    for (let i = 0; i < 100; i++) stepWorld(world, hold({ accel: true }));
    const forward = world.player.speed;
    for (let i = 0; i < 20; i++) stepWorld(world, hold({ reverse: true }));
    expect(world.player.speed).toBeLessThan(forward - 1);
    expect(world.player.speed).toBeGreaterThan(0);
  });

  it("S brakes to a stop without rolling backward", () => {
    const world = createWorld(1);
    for (let i = 0; i < 100; i++) stepWorld(world, hold({ accel: true }));
    for (let i = 0; i < 80; i++) stepWorld(world, hold({ brake: true }));
    expect(world.player.speed).toBeGreaterThanOrEqual(0);
    expect(world.player.speed).toBeLessThan(0.2);
  });

  it("gravity speeds a coast downhill and slows a coast uphill", () => {
    function coast(x: number, speed: number): number {
      const world = createWorld(1);
      const ground = sampleGround(GREY_BOX_LEVEL, x);
      world.player.x = x;
      world.player.y = (ground?.y ?? 0) + 0.28;
      world.player.speed = speed;
      world.player.vx = speed;
      for (let i = 0; i < 28; i++) stepWorld(world, hold({}));
      return world.player.speed;
    }
    const downhill = coast(20, 8);
    const uphill = coast(32, 8);
    const flat = coast(8, 8);
    expect(downhill).toBeGreaterThan(flat + 0.4);
    expect(uphill).toBeLessThan(flat - 0.4);
  });

  it("a jump and landing keep most of the rolling speed", () => {
    const world = createWorld(1);
    for (let i = 0; i < 140; i++) stepWorld(world, hold({ accel: true }));
    const before = world.player.speed;
    stepWorld(world, hold({ accel: true, jump: true, jumpPressed: true }));
    for (let i = 0; i < 6; i++) stepWorld(world, hold({}));
    expect(world.player.grounded).toBe(false);
    expect(world.player.vx).toBeGreaterThan(before * 0.9);
    for (let i = 0; i < 70; i++) {
      stepWorld(world, hold({}));
      if (world.player.grounded) break;
    }
    expect(world.player.grounded).toBe(true);
    expect(world.player.speed).toBeGreaterThan(before * 0.75);
  });

  it("flying into a platform side does not snap the rider on top", () => {
    const world = createWorld(1);
    world.player.x = 120.6;
    world.player.y = 1.5;
    world.player.vx = 14;
    world.player.vy = -0.4;
    world.player.speed = 14;
    world.player.grounded = false;
    world.started = true;
    let bounced = false;
    for (let i = 0; i < 20; i++) {
      stepWorld(world, hold({}));
      if (world.player.vx <= 0 && world.player.x < 122.3) bounced = true;
      expect(world.player.grounded).toBe(false);
      expect(world.player.y).toBeLessThan(2.7);
      if (world.crashTicks > 0) break;
    }
    expect(bounced).toBe(true);
    expect(world.player.x).toBeLessThan(122.4);
  });

  it("coming down onto a rising slope lands instead of falling through", () => {
    const world = createWorld(1);
    world.started = true;
    world.player.x = 336.4;
    world.player.y = 1.28;
    world.player.speed = 18;
    world.player.vx = 18;
    world.player.grounded = true;
    stepWorld(world, hold({ accel: true, jump: true, jumpPressed: true }));
    let landed = false;
    for (let i = 0; i < 80; i++) {
      stepWorld(world, hold({ accel: true }));
      const ground = sampleGround(GREY_BOX_LEVEL, world.player.x);
      expect(world.crashTicks).toBe(0);
      if (ground) expect(world.player.y).toBeGreaterThan(ground.y - 0.05);
      if (world.player.grounded && world.player.x > 348) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(world.player.y).toBeGreaterThan(1.2);
  });

  it("an airborne rider under the ground crashes and respawns", () => {
    const world = createWorld(1);
    world.started = true;
    world.respawnX = 138;
    world.player.x = 160;
    world.player.y = 0.4;
    world.player.vx = 4;
    world.player.vy = -1;
    world.player.grounded = false;
    stepWorld(world, hold({}));
    expect(world.crashTicks).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({}));
    expect(world.crashTicks).toBe(0);
    expect(world.player.x).toBeCloseTo(138, 1);
    expect(world.player.grounded).toBe(true);
  });

  it("riding backward off the left end crashes and respawns", () => {
    const world = createWorld(1);
    world.started = true;
    world.player.x = 0.2;
    world.player.y = 4.48;
    world.player.speed = -8;
    world.player.vx = -8;
    for (let i = 0; i < 20; i++) {
      stepWorld(world, hold({ reverse: true }));
      if (world.crashTicks > 0) break;
    }
    expect(world.crashTicks).toBeGreaterThan(0);
    expect(world.player.x).toBeLessThan(0);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({}));
    expect(world.crashTicks).toBe(0);
    expect(world.player.x).toBeCloseTo(GREY_BOX_LEVEL.spawnX, 1);
  });

  it("riding past the right end crashes and respawns", () => {
    const world = createWorld(1);
    world.started = true;
    world.respawnX = 388;
    world.player.x = 435.6;
    world.player.y = 3.68;
    world.player.speed = 12;
    world.player.vx = 12;
    for (let i = 0; i < 20; i++) {
      stepWorld(world, hold({ accel: true }));
      if (world.crashTicks > 0) break;
    }
    expect(world.crashTicks).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({}));
    expect(world.crashTicks).toBe(0);
    expect(world.player.x).toBeCloseTo(388, 1);
  });

  it("track has a gap with no ground", () => {
    expect(sampleGround(GREY_BOX_LEVEL, 73)).toBeNull();
    expect(sampleGround(GREY_BOX_LEVEL, 116)).toBeNull();
    expect(sampleGround(GREY_BOX_LEVEL, 10)).not.toBeNull();
    expect(sampleGround(GREY_BOX_LEVEL, 123)).not.toBeNull();
  });
});

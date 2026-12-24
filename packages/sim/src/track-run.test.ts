import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { createWorld, GREY_BOX_LEVEL, sampleGround, stepWorld } from "./index.ts";

const OBSTACLES = GREY_BOX_LEVEL.elements.filter(({ type }) => ["crate", "cone", "barrier"].includes(type));

function hold(partial: Partial<Input>): Input {
  return { ...EMPTY_INPUT, ...partial };
}

function gapSoon(x: number): boolean {
  return sampleGround(GREY_BOX_LEVEL, x) !== null && sampleGround(GREY_BOX_LEVEL, x + 1.15) === null;
}

function obstacleSoon(x: number): boolean {
  return OBSTACLES.some(({ frame, element }) => {
    const left = frame.x + element.shape.bounds.left;
    return x > left - 6.8 && x < left - 5.0;
  });
}

describe("long course", () => {
  it("plain ollie cannot clear the first pop gap, crouch-pop can", () => {
    function attempt(pop: boolean): { x: number; crashed: boolean; landed: boolean } {
      const world = createWorld(1);
      world.player.x = 100;
      world.player.y = 2.88;
      world.player.speed = 18;
      world.player.vx = 18;
      let jumped = false;
      for (let i = 0; i < 90; i++) {
        const near = world.player.grounded && world.player.x >= 107.2 && !jumped;
        if (near) jumped = true;
        stepWorld(
          world,
          hold({
            accel: true,
            jump: near,
            jumpPressed: near,
            pop: near && pop,
          }),
        );
        if (world.crashTicks > 0) return { x: world.player.x, crashed: true, landed: false };
        if (jumped && world.player.grounded && world.player.x > 120) {
          return { x: world.player.x, crashed: false, landed: true };
        }
      }
      return { x: world.player.x, crashed: world.crashTicks > 0, landed: false };
    }
    const plain = attempt(false);
    const popped = attempt(true);
    expect(plain.crashed).toBe(true);
    expect(popped.landed).toBe(true);
    expect(popped.x).toBeGreaterThan(122.15);
    expect(popped.landed).toBe(true);
  });

  it("a bot can finish the course", () => {
    const world = createWorld(1);
    let crashes = 0;
    for (let i = 0; i < 64 * 80; i++) {
      const p = world.player;
      const pop = p.grounded && gapSoon(p.x) && p.x > 100;
      const hop = p.grounded && obstacleSoon(p.x);
      const press = pop || hop;
      stepWorld(
        world,
        hold({
          accel: true,
          jump: press,
          jumpPressed: press,
          pop,
        }),
      );
      if (world.crashTicks === 36) crashes += 1;
      if (world.finished) break;
    }
    expect(crashes).toBe(0);
    expect(world.finished).toBe(true);
    expect(world.finishTicks).toBeGreaterThan(64 * 12);
  });

  it("crashing an obstacle respawns at the last checkpoint", () => {
    const world = createWorld(1);
    world.respawnX = 138;
    world.player.x = 163.4;
    world.player.y = 0.88;
    world.player.speed = 10;
    world.started = true;
    for (let i = 0; i < 12; i++) stepWorld(world, hold({ accel: true }));
    expect(world.crashTicks).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) stepWorld(world, hold({}));
    expect(world.crashTicks).toBe(0);
    expect(world.player.x).toBeCloseTo(138, 1);
  });
});

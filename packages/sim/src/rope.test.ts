import { AIR_DRAG, GRAVITY, MAX_SPEED, ROPE_CUSHION, ROPE_PUMP_TOP_SPEED, TICK_DT } from "@skate2die/content";
import type { Input } from "@skate2die/protocol";
import { describe, expect, it } from "vitest";
import {
  cloneWorld,
  createWorld,
  GREY_BOX_LEVEL,
  hashWorld,
  Level,
  type PlayerState,
  Rope,
  sampleGround,
  stepWorld,
  type World,
} from "./index.ts";
import { flatLevel, hold } from "./testing.ts";

const HOOK = { type: "grapple-hook", x: 50, y: 14 };
const LEVEL = flatLevel(HOOK);
const HELD = hold({ rope: true });

type Motion = Pick<PlayerState, "x" | "y" | "vx" | "vy">;

/** A rider in the air, one tick after `motion`, so that the hooks have noticed them. */
function airborne(level: Level, motion: Motion): World {
  const world = createWorld(1, level);
  Object.assign(world.player, { ...motion, grounded: false });
  world.started = true;
  stepWorld(world, hold({}), level);
  return world;
}

function speed({ player: { vx, vy } }: World): number {
  return Math.hypot(vx, vy);
}

function energy(world: World): number {
  return speed(world) ** 2 / 2 + GRAVITY * world.player.y;
}

function ride(world: World, ticks: number, level = LEVEL, input: (world: World) => Input = () => HELD): World[] {
  return Array.from({ length: ticks }, () => {
    stepWorld(world, input(world), level);
    return cloneWorld(world);
  });
}

const BESIDE_THE_HOOK: Motion = { x: 44, y: 12, vx: 2, vy: 0 };

describe("catching a hook", () => {
  it("holding catches in the same tick, releasing lets go", () => {
    const world = airborne(LEVEL, BESIDE_THE_HOOK);
    stepWorld(world, HELD, LEVEL);
    expect(world.rope.hook).toBe(0);
    stepWorld(world, hold({}), LEVEL);
    expect(world.rope.hook).toBeNull();
  });

  it("does nothing on the ground", () => {
    const level = flatLevel({ type: "grapple-hook", x: 2, y: 5 });
    const world = createWorld(1, level);
    ride(world, 10, level);
    expect(world.rope.hook).toBeNull();
    expect(world.player.grounded).toBe(true);
  });

  it.each([[5, null], [7, 0]])("with a range of %d m, 6.3 m away gives %s", (range, hook) => {
    const level = flatLevel({ ...HOOK, props: { range } });
    const world = airborne(level, BESIDE_THE_HOOK);
    stepWorld(world, HELD, level);
    expect(world.rope.hook).toBe(hook);
  });

  it("does not catch a hook below the rider", () => {
    const world = airborne(LEVEL, { x: 50, y: 17, vx: 0, vy: 0 });
    stepWorld(world, HELD, LEVEL);
    expect(world.rope.hook).toBeNull();
  });

  it("prefers the hook ahead over a nearer one behind", () => {
    const level = flatLevel({ ...HOOK, x: 47 }, { ...HOOK, x: 56 });
    const caught = (vx: number) => {
      const world = airborne(level, { x: 50, y: 11, vx, vy: 0 });
      stepWorld(world, HELD, level);
      return world.rope.hook;
    };
    expect(caught(5)).toBe(1);
    expect(caught(-5)).toBe(0);
  });

  it("points at the hook it would catch", () => {
    const world = airborne(LEVEL, BESIDE_THE_HOOK);
    expect(new Rope(world, LEVEL).target).toEqual({ x: 50, y: 14 });
    world.elements[0]!.touching = false;
    expect(new Rope(world, LEVEL).target).toBeNull();
  });
});

describe("swinging", () => {
  it("is fastest at the bottom and rises on the other side", () => {
    const world = airborne(LEVEL, BESIDE_THE_HOOK);
    const swing = ride(world, 200);
    const lowest = swing.reduce((a, b) => (b.player.y < a.player.y ? b : a));
    expect(lowest.player.x).toBeCloseTo(50, 0);
    expect(speed(lowest)).toBeGreaterThan(speed(swing[0]!) + 5);
    expect(Math.max(...swing.map(({ player }) => player.x))).toBeGreaterThan(54);
  });

  it("makes no energy and loses only what the air takes", () => {
    const world = airborne(LEVEL, BESIDE_THE_HOOK);
    const start = energy(world);
    const swing = ride(world, 640);
    const drag = swing.reduce((sum, now) => sum + AIR_DRAG * speed(now) ** 3 * TICK_DT, 0);
    expect(Math.max(...swing.map(energy))).toBeLessThan(start + 1.5);
    expect(Math.abs(energy(world) - (start - drag))).toBeLessThan(2);
  });

  it("hangs still when there is no speed", () => {
    const world = airborne(LEVEL, { x: 50, y: 9, vx: 0, vy: 0 });
    ride(world, 320);
    expect(speed(world)).toBeLessThan(1.5);
  });

  it("Left and Right pump it, up to a limit", () => {
    const pump = ({ player }: World) => hold({ rope: true, accel: player.vx > 0, reverse: player.vx < 0 });
    const top = (input: (world: World) => Input) =>
      Math.max(...ride(airborne(LEVEL, { x: 47, y: 10, vx: 0, vy: 0 }), 960, LEVEL, input).slice(480).map(speed));
    expect(top(pump)).toBeGreaterThan(top(() => HELD) + 4);
    expect(top(pump)).toBeLessThan(ROPE_PUMP_TOP_SPEED + 0.5);
  });

  it.each<[string, Motion]>([
    ["flying away from the hook", { x: 53, y: 11, vx: 12, vy: -4 }],
    ["falling straight below the hook", { x: 50, y: 10, vx: 0, vy: -10 }],
  ])("turns a rider %s onto the swing without a jerk or a loss of speed", (_, motion) => {
    const world = airborne(LEVEL, motion);
    const caught = [cloneWorld(world), ...ride(world, 20)];
    const start = energy(world);
    caught.slice(1).forEach((now, i) => {
      const before = caught[i]!;
      const change = Math.hypot(now.player.vx - before.player.vx, now.player.vy - before.player.vy);
      const swing = speed(before) ** 2 / now.rope.length;
      expect(change).toBeLessThan((ROPE_CUSHION + swing + GRAVITY) * TICK_DT);
      expect(Math.abs(energy(now) - start)).toBeLessThan(3);
    });
    expect(new Rope(world, LEVEL).isTaut).toBe(true);
  });

  it("starts slack on the way to the hook, then goes taut", () => {
    const world = airborne(LEVEL, { x: 43, y: 11, vx: 16, vy: 4 });
    const slack = ride(world, 60).map((now) => new Rope(now, LEVEL)).map((rope) => ({ slack: rope.slack, isTaut: rope.isTaut }));
    expect(slack[0]!.isTaut).toBe(false);
    expect(Math.max(...slack.map((rope) => rope.slack))).toBeGreaterThan(0);
    expect(slack.some((rope) => rope.isTaut)).toBe(true);
  });
});

describe("letting go", () => {
  it("throws the rider along the swing with its full speed, also above the usual limit", () => {
    const world = airborne(LEVEL, { x: 44, y: 13, vx: 0, vy: -21 });
    while (world.player.x < 50) stepWorld(world, HELD, LEVEL);
    const before = cloneWorld(world);
    expect(before.player.vx).toBeGreaterThan(MAX_SPEED);
    const { x, y, vx, vy } = before.player;
    expect(((x - 50) * vx + (y - 14) * vy) / speed(before)).toBeCloseTo(0, 3);

    stepWorld(world, hold({}), LEVEL);
    expect(world.player.vx).toBeCloseTo(vx, 0);
    expect(world.player.vy).toBeCloseTo(vy - GRAVITY * TICK_DT, 1);
  });

  it("makes one flight for scoring, worth as much as one without the rope", () => {
    const level = flatLevel({ ...HOOK, x: 20, y: 7 });
    const flight = (rope: boolean, trickAt: number) => {
      const world = createWorld(1, level);
      Object.assign(world.player, { x: 14, speed: 12, vx: 12 });
      stepWorld(world, hold({ jump: true, jumpPressed: true, pop: true }), level);
      let catches = 0;
      let kickflipAt = 0;
      for (let i = 1; !world.player.grounded && i < 300; i++) {
        const isHeld = rope && i < 40;
        // On the rope an arrow only swings; the one pressed after it starts the trick.
        const press = i === trickAt || (isHeld && i === 20);
        stepWorld(world, hold({ rope: isHeld, up: press, upPressed: press }), level);
        if (world.rope.hook !== null) catches += 1;
        if (!kickflipAt && world.score.channels.roll.id) kickflipAt = i;
        if (!world.player.grounded) expect(world.score.total).toBe(0);
      }
      return { catches, kickflipAt, total: world.score.total };
    };
    const swung = flight(true, 45);
    expect(swung.catches).toBeGreaterThan(20);
    expect(swung.kickflipAt).toBe(45);
    expect(swung.total).toBeGreaterThan(0);
    expect(swung.total).toBe(flight(false, 5).total);
  });
});

describe("collisions and crashes on the rope", () => {
  it("does not pass through the side of a platform", () => {
    const level = Level.parse({
      ...LEVEL.data,
      terrain: [[{ x: 0, y: 1 }, { x: 40, y: 1 }], [{ x: 53, y: 12 }, { x: 80, y: 12 }]],
    });
    const world = airborne(level, { x: 45, y: 10, vx: 8, vy: 0 });
    let bounces = 0;
    for (const { player } of ride(world, 300, level)) {
      if (player.vx < 0 && player.x > 52.5) bounces += 1;
      const ground = sampleGround(level, player.x);
      if (ground) expect(player.y).toBeGreaterThan(ground.y);
    }
    expect(bounces).toBeGreaterThan(0);
    expect(world.rope.hook).toBe(0);
  });

  it("lands on the ground it swings into, also uphill, and lets go", () => {
    const level = Level.parse({
      ...LEVEL.data,
      terrain: [[{ x: 0, y: 1 }, { x: 50, y: 7 }, { x: 70, y: 17 }, { x: 90, y: 17 }]],
    });
    const world = airborne(level, { x: 48, y: 8, vx: 9, vy: 0 });
    const end = ride(world, 64, level).find(({ player }) => player.grounded)!;
    expect(end.crashTicks).toBe(0);
    expect(end.rope).toEqual({ hook: null, length: 0, fling: 0 });
  });

  it("a crash lets go, and the rope stays off until the next flight", () => {
    const level = flatLevel({ ...HOOK, y: 9 }, { type: "crate", x: 53, y: 1, props: { height: 6 } });
    const world = airborne(level, { x: 45, y: 6, vx: 6, vy: 0 });
    const swing = ride(world, 200, level);
    expect(swing[0]!.rope.hook).toBe(0);
    const crash = swing.findIndex(({ crashTicks }) => crashTicks > 0);
    expect(crash).toBeGreaterThan(0);
    for (const { rope } of swing.slice(crash)) expect(rope).toEqual({ hook: null, length: 0, fling: 0 });
    expect(world.player.grounded).toBe(true);
  });

  it("a BAIL lets go", () => {
    const level = flatLevel({ ...HOOK, y: 9, props: { range: 14 } });
    const world = airborne(level, { x: 40, y: 2, vx: 4, vy: -2 });
    stepWorld(world, hold({ up: true, upPressed: true }), level);
    const flight = ride(world, 30, level);
    expect(flight[0]!.rope.hook).toBe(0);
    const bail = flight.find(({ player }) => player.grounded)!;
    expect(bail.player.lastTrick).toBe("BAIL");
    expect(bail.player.bail).toBeGreaterThan(0);
    expect(bail.rope.hook).toBeNull();
  });
});

describe("rope state", () => {
  const swinging = () => {
    const world = airborne(LEVEL, BESIDE_THE_HOOK);
    ride(world, 30);
    return world;
  };

  it("restored from JSON in the middle of a swing, continues the same ride", () => {
    const world = swinging();
    const restored = JSON.parse(JSON.stringify(world)) as World;
    expect(cloneWorld(restored)).toEqual(world);
    const release = (now: World) => hold({ rope: now.tick < 90, accel: true });
    const hashes = (from: World) => ride(from, 200, LEVEL, release).map(hashWorld);
    expect(hashes(restored)).toEqual(hashes(world));
  });

  it("stepping a clone leaves the original alone, and the hash covers the rope", () => {
    const world = swinging();
    const before = hashWorld(world);
    ride(cloneWorld(world), 50);
    expect(hashWorld(world)).toBe(before);
    const other = cloneWorld(world);
    other.rope.length += 0.5;
    expect(hashWorld(other)).not.toBe(before);
  });
});

describe("the long course", () => {
  /** Rolls to the first wide gap, does a plain ollie and lets go on the way up. */
  function crossGap(rope: boolean): World {
    const world = createWorld(1);
    Object.assign(world.player, { x: 80, y: 2.88 });
    world.respawnX = 80;
    let hasSwung = false;
    for (let i = 0; i < 640 && world.crashTicks === 0; i++) {
      const { x, vy, grounded } = world.player;
      if (grounded && x > 122) break;
      hasSwung ||= world.rope.hook !== null && x > 115 && vy > 5;
      const jump = grounded && x > 107;
      stepWorld(world, hold({ accel: true, jump, jumpPressed: jump, rope: rope && !hasSwung }));
    }
    return world;
  }

  it("a plain ollie clears the widest gap only with the rope", () => {
    expect(crossGap(false).crashTicks).toBeGreaterThan(0);
    const world = crossGap(true);
    expect(world.crashTicks).toBe(0);
    expect(world.player.grounded).toBe(true);
    expect(world.player.bail).toBe(0);
    expect(world.player.x).toBeGreaterThan(122.15);
  });

  it("has a hook over each of its three widest gaps", () => {
    const hooks = GREY_BOX_LEVEL.elements.filter(({ element }) => element.holdsRope).map(({ frame }) => frame.x);
    expect(hooks).toEqual([115.1, 282.6, 374.8]);
    for (const x of hooks) expect(sampleGround(GREY_BOX_LEVEL, x)).toBeNull();
  });
});

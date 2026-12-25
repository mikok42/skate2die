import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { cloneWorld, comboLabel, createWorld, hashWorld, pendingScore, stepWorld, streakMultiplier, type World } from "./index.ts";
import { ChainModel } from "./scoring/chain-model.ts";
import { channelTrick } from "./scoring/combo.ts";
import { PairModel } from "./scoring/pair-model.ts";
import { VarietyModel } from "./scoring/variety-model.ts";
import { allTricks } from "./scoring/tricks.ts";

it("every unfinished trick bails the landing", () => {
  expect(allTricks().map((trick) => trick.id)).toEqual(["kickflip", "heelflip", "shove-it", "grab"]);
});

function hold(partial: Partial<Input>): Input {
  return { ...EMPTY_INPUT, ...partial };
}

function ride(world: World, ticks: number, input: Partial<Input> = { accel: true }): void {
  for (let i = 0; i < ticks; i++) stepWorld(world, hold(input));
}

function jump(world: World, pop = false): void {
  stepWorld(world, hold({ accel: true, jump: true, jumpPressed: true, pop }));
}

function land(world: World): void {
  landHolding(world, {});
}

function landHolding(world: World, keep: Partial<Input>): void {
  for (let i = 0; i < 90; i++) {
    stepWorld(world, hold({ accel: true, ...keep }));
    if (world.player.grounded && i > 2) return;
  }
  throw new Error("did not land");
}

const REF = [
  { id: "kickflip" as const, value: 100 },
  { id: "shove-it" as const, value: 80 },
  { id: "grab" as const, value: 50 },
];

describe("tricks", () => {
  it("registers one trick per arrow with the given base points and channel", () => {
    expect(allTricks().map((trick) => [trick.id, trick.basePoints, trick.channel])).toEqual([
      ["kickflip", 100, "roll"],
      ["heelflip", 120, "roll"],
      ["shove-it", 80, "yaw"],
      ["grab", 50, "hands"],
    ]);
  });
});

describe("score models", () => {
  it("variety multiplies by distinct tricks: kickflip, shove-it, grab = 690", () => {
    expect(new VarietyModel().score(REF).total).toBe(690);
  });

  it("chain escalates by 1.5: kickflip, shove-it, grab = 332.5", () => {
    expect(new ChainModel().score(REF).total).toBe(332.5);
  });

  it("pairs add sqrt of each pair: kickflip, shove-it, grab is about 453", () => {
    expect(new PairModel().score(REF).total).toBeCloseTo(453.399, 2);
  });

  it("a repeated trick is worth base / 2^k before the model", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    expect(world.score.entries.map((entry) => entry.value)).toEqual([100, 50]);
  });
});

describe("combo rules", () => {
  it("an arrow held at takeoff does nothing until pressed again", () => {
    const world = createWorld(1);
    ride(world, 30);
    stepWorld(world, hold({ accel: true, right: true, jump: true, jumpPressed: true }));
    stepWorld(world, hold({ accel: true, right: true }));
    expect(channelTrick(world.score, "yaw")).toBeNull();
    stepWorld(world, hold({ accel: true }));
    stepWorld(world, hold({ right: true, rightPressed: true }));
    expect(channelTrick(world.score, "yaw")).toBe("shove-it");
  });

  it("Space plus Up still starts a kickflip", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world);
    stepWorld(world, hold({ jump: true, up: true, upPressed: true }));
    expect(channelTrick(world.score, "roll")).toBe("kickflip");
  });

  it("a fresh press shortly before the current trick ends is buffered on the same channel", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 14, {});
    stepWorld(world, hold({ left: true, leftPressed: true }));
    expect(world.score.channels.roll.buffer).toBe("heelflip");
    ride(world, 6, {});
    expect(world.score.entries.map((entry) => entry.id)).toEqual(["kickflip"]);
    expect(channelTrick(world.score, "roll")).toBe("heelflip");
  });

  it.each([
    ["kickflip", { up: true, upPressed: true }, {}],
    ["heelflip", { left: true, leftPressed: true }, {}],
    ["shove-it", { right: true, rightPressed: true }, {}],
    ["grab", { grab: true, grabPressed: true }, { grab: true }],
  ] as const)("an unfinished %s bails, loses the flight and ends the streak", (id, press, keep) => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    const kept = id === "kickflip" ? "shove-it" : "kickflip";
    if (kept === "shove-it") {
      stepWorld(world, hold({ right: true, rightPressed: true }));
      ride(world, 14, {});
    } else {
      stepWorld(world, hold({ up: true, upPressed: true }));
      ride(world, 18, {});
    }
    expect(world.score.entries.map((entry) => entry.id)).toEqual([kept]);
    while (!world.player.grounded && world.player.vy > -8) stepWorld(world, hold({}));
    stepWorld(world, hold(press));
    const speed = world.player.vx;
    landHolding(world, keep);
    expect(world.crashTicks).toBe(0);
    expect(world.score.entries).toEqual([]);
    expect(world.score.total).toBe(0);
    expect(world.score.streak).toBe(0);
    expect(world.score.flash).toBe("lost");
    expect(world.player.bail).toBe(28);
    expect(world.player.lastTrick).toBe("BAIL");
    expect(world.player.speed).toBeLessThan(Math.abs(speed) * 0.5);
    expect(world.score.jumpHeightTicks).toBeGreaterThan(0);
  });

  it("ollie adds a flat 10 outside the model", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world);
    expect(pendingScore(world.score).total).toBe(10);
    land(world);
    expect(world.score.total).toBe(10);
    expect(world.score.streak).toBe(0);
  });

  it("points stay pending until a clean landing, and a crash loses them", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    expect(world.score.total).toBe(0);
    expect(pendingScore(world.score).total).toBe(130);
    world.player.y = -8;
    stepWorld(world, hold({}));
    expect(world.crashTicks).toBeGreaterThan(0);
    expect(world.score.total).toBe(0);
    expect(pendingScore(world.score).total).toBe(0);
    expect(world.score.flash).toBe("lost");
  });

  it("a clean landing banks the flight at once", () => {
    const world = createWorld(1, undefined, "pairs");
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    stepWorld(world, hold({ right: true, rightPressed: true }));
    ride(world, 14, {});
    stepWorld(world, hold({ grab: true, grabPressed: true }));
    ride(world, 12, { grab: true });
    stepWorld(world, hold({}));
    const pending = pendingScore(world.score).total;
    expect(pending).toBeGreaterThan(400);
    land(world);
    expect(world.score.total).toBe(Math.round(pending));
    expect(world.score.flash).toBe("banked");
    expect(world.score.streak).toBe(3);
  });

  it("a later ollie banks on its own and does not add to the streak", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world);
    land(world);
    expect(world.score.total).toBe(10);
    ride(world, 10, {});
    jump(world);
    land(world);
    expect(world.score.total).toBe(20);
    expect(world.score.streak).toBe(0);
  });

  it("snapshot and restore keep the score", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world);
    stepWorld(world, hold({ up: true, upPressed: true }));
    const restored = JSON.parse(JSON.stringify(world)) as World;
    expect(hashWorld(restored)).toBe(hashWorld(world));
    stepWorld(world, hold({}));
    stepWorld(restored, hold({}));
    expect(hashWorld(restored)).toBe(hashWorld(world));
    const other = cloneWorld(world);
    other.score.total = 9;
    expect(hashWorld(other)).not.toBe(hashWorld(world));
  });

  it("two or three tricks fit in a crouch pop", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    let air = 0;
    while (!world.player.grounded && air < 90) {
      stepWorld(world, hold({}));
      air += 1;
    }
    expect(air).toBeGreaterThanOrEqual(18 + 18);
    expect(air).toBeGreaterThanOrEqual(18 + 14 + 12);
  });
});

describe("overlaps", () => {
  it("grab held through one kickflip scores 450 plus the ollie on variety", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ grab: true, grabPressed: true }));
    ride(world, 4, { grab: true });
    stepWorld(world, hold({ grab: true, up: true, upPressed: true }));
    ride(world, 18, { grab: true });
    expect(world.player.grabPose).toBeGreaterThan(0);
    expect(world.score.poseGrab).toBeGreaterThan(0);
    stepWorld(world, hold({}));
    const values = Object.fromEntries(world.score.entries.map((entry) => [entry.id, entry.value]));
    expect(values.grab).toBe(75);
    expect(values.kickflip).toBe(150);
    expect(pendingScore(world.score).total).toBe(592.5);
    land(world);
    expect(world.score.total).toBe(593);
    expect(world.score.streak).toBe(2);
  });

  it("the same two tricks done separately score 300 plus the ollie", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ grab: true, grabPressed: true }));
    ride(world, 12, { grab: true });
    stepWorld(world, hold({}));
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    land(world);
    expect(world.score.total).toBe(405);
    expect(world.score.streak).toBe(2);
  });

  it("a shove-it pressed during a kickflip is ignored", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 6, {});
    stepWorld(world, hold({ right: true, rightPressed: true }));
    expect(channelTrick(world.score, "roll")).toBe("kickflip");
    expect(channelTrick(world.score, "yaw")).toBeNull();
    expect(world.score.poseShove).toBe(0);
    expect(comboLabel(world.score, true)).not.toContain("SHOVE-IT");
  });

  it("a kickflip pressed during a shove-it is ignored", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ right: true, rightPressed: true }));
    ride(world, 4, {});
    stepWorld(world, hold({ up: true, upPressed: true }));
    expect(channelTrick(world.score, "yaw")).toBe("shove-it");
    expect(channelTrick(world.score, "roll")).toBeNull();
    expect(world.score.poseFlip).toBe(0);
  });

  it("a shove-it can start after the kickflip finishes in the air", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    expect(world.score.entries.map((entry) => entry.id)).toEqual(["kickflip"]);
    stepWorld(world, hold({ right: true, rightPressed: true }));
    expect(channelTrick(world.score, "yaw")).toBe("shove-it");
  });

  it.each([
    ["kickflip", { up: true, upPressed: true }, {}],
    ["heelflip", { left: true, leftPressed: true }, {}],
    ["shove-it", { right: true, rightPressed: true }, {}],
  ] as const)("a grab still overlaps a %s", (id, press, keep) => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ grab: true, grabPressed: true }));
    ride(world, 2, { grab: true });
    stepWorld(world, hold({ grab: true, ...press }));
    ride(world, id === "shove-it" ? 14 : 18, { grab: true, ...keep });
    expect(world.score.entries.find((entry) => entry.id === id)?.overlapped).toBe(true);
    expect(comboLabel(world.score, true)).toContain("*");
  });

  it("one continuous grab is one grab, and grabbing again is a repeat", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ grab: true, grabPressed: true }));
    ride(world, 20, { grab: true });
    stepWorld(world, hold({ up: true, upPressed: true, grab: true }));
    ride(world, 18, { grab: true });
    expect(world.score.entries.filter((entry) => entry.id === "grab")).toHaveLength(0);
    expect(channelTrick(world.score, "hands")).toBe("grab");
    stepWorld(world, hold({}));
    expect(world.score.entries.filter((entry) => entry.id === "grab")).toHaveLength(1);
    stepWorld(world, hold({ grab: true, grabPressed: true }));
    ride(world, 12, { grab: true });
    stepWorld(world, hold({}));
    const grabs = world.score.entries.filter((entry) => entry.id === "grab");
    expect(grabs).toHaveLength(2);
    expect(grabs[1]!.value).toBe(25);
  });

  it("orders model inputs by start tick, overlap first", () => {
    const world = createWorld(1, undefined, "chain");
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ grab: true, grabPressed: true }));
    ride(world, 2, { grab: true });
    stepWorld(world, hold({ grab: true, up: true, upPressed: true }));
    ride(world, 18, { grab: true });
    stepWorld(world, hold({}));
    expect(world.score.entries.map((entry) => entry.id)).toEqual(["kickflip", "grab"]);
    // grab started first: 75 + 150 * 1.5 = 300, plus ollie 10
    expect(pendingScore(world.score).total).toBe(405);
  });
});

describe("streak", () => {
  function kickflip(world: World): void {
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    land(world);
  }

  function shove(world: World): void {
    jump(world, true);
    stepWorld(world, hold({ right: true, rightPressed: true }));
    ride(world, 14, {});
    land(world);
  }

  it("grows by a quarter for each extra clean trick", () => {
    const world = createWorld(1);
    ride(world, 30);
    kickflip(world);
    expect(world.score.streak).toBe(1);
    expect(world.score.total).toBe(130);
    shove(world);
    expect(world.score.streak).toBe(2);
    expect(world.score.total).toBe(130 + Math.round(80 * 1.25 + 30));
  });

  it("caps the multiplier at 4", () => {
    expect(streakMultiplier(1)).toBe(1);
    expect(streakMultiplier(2)).toBe(1.25);
    expect(streakMultiplier(5)).toBe(2);
    expect(streakMultiplier(13)).toBe(4);
    expect(streakMultiplier(20)).toBe(4);
  });

  it("ends on a crash and keeps points already banked", () => {
    const world = createWorld(1);
    ride(world, 30);
    kickflip(world);
    const banked = world.score.total;
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    world.player.y = -8;
    stepWorld(world, hold({}));
    expect(world.crashTicks).toBeGreaterThan(0);
    expect(world.score.total).toBe(banked);
    expect(world.score.streak).toBe(0);
    expect(world.score.flash).toBe("lost");
    expect(world.score.streakLostTicks).toBeGreaterThan(0);
  });

  it("a bail loses the whole flight and keeps points already banked", () => {
    const world = createWorld(1);
    ride(world, 30);
    kickflip(world);
    const banked = world.score.total;
    jump(world, true);
    stepWorld(world, hold({ right: true, rightPressed: true }));
    ride(world, 14, {});
    while (!world.player.grounded && world.player.vy > -8) stepWorld(world, hold({}));
    stepWorld(world, hold({ up: true, upPressed: true }));
    land(world);
    expect(world.player.bail).toBe(28);
    expect(world.score.total).toBe(banked);
    expect(world.score.streak).toBe(0);
    expect(world.score.flash).toBe("lost");
    expect(world.score.streakLostTicks).toBeGreaterThan(0);
  });

  it("ends after 4 s without a trick, and not one tick sooner", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    for (let i = 0; i < 24 && world.score.streakLeft !== 256; i++) stepWorld(world, hold({}));
    expect(world.score.streakLeft).toBe(256);
    land(world);
    expect(world.score.streak).toBe(1);
    const left = world.score.streakLeft;
    ride(world, left - 1, {});
    expect(world.score.streak).toBe(1);
    expect(world.score.streakLeft).toBe(1);
    stepWorld(world, hold({}));
    expect(world.score.streak).toBe(0);
    expect(world.score.flash).toBe("streak");
    expect(world.score.streakLostTicks).toBeGreaterThan(0);
  });

  it("counts a repeated trick over the whole streak", () => {
    const world = createWorld(1);
    ride(world, 30);
    kickflip(world);
    expect(world.score.total).toBe(130);
    kickflip(world);
    expect(world.score.streak).toBe(2);
    expect(world.score.total).toBe(130 + Math.round(50 * 1.25 + 30));
  });

  it("an ollie does not refresh the 4 s timer", () => {
    const world = createWorld(1);
    ride(world, 30);
    kickflip(world);
    ride(world, 40, {});
    const left = world.score.streakLeft;
    jump(world);
    land(world);
    expect(world.score.streak).toBe(1);
    expect(world.score.streakLeft).toBeLessThan(left);
    expect(world.score.streakLeft).toBeLessThan(256);
  });
});

describe("jumps", () => {
  it("a high ollie pays 30 outside the multiplier and does not refresh the streak", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    land(world);
    expect(world.score.total).toBe(130);
    ride(world, 40, {});
    const left = world.score.streakLeft;
    for (let i = 0; i < 8; i++) stepWorld(world, hold({ accel: true, grab: true }));
    stepWorld(world, hold({ accel: true, jump: true, jumpPressed: true, pop: true }));
    expect(pendingScore(world.score).total).toBe(30);
    expect(comboLabel(world.score, true)).toContain("HIGH OLLIE");
    land(world);
    expect(world.score.total).toBe(160);
    expect(world.score.streak).toBe(1);
    expect(world.score.streakLeft).toBeLessThan(left);
  });

  it("shows ordinary and high ollie height after landing, and after a bail", () => {
    const ordinary = createWorld(1);
    ride(ordinary, 30);
    jump(ordinary);
    land(ordinary);
    expect(ordinary.score.jumpHeight).toBe(1.4);
    expect(ordinary.score.jumpHeightTicks).toBeGreaterThan(0);

    const high = createWorld(1);
    ride(high, 30);
    for (let i = 0; i < 8; i++) stepWorld(high, hold({ accel: true, grab: true }));
    stepWorld(high, hold({ accel: true, jump: true, jumpPressed: true, pop: true }));
    land(high);
    expect(high.score.jumpHeight).toBe(2.7);
    expect(high.score.total).toBe(30);

    const bailed = createWorld(1);
    ride(bailed, 30);
    jump(bailed, true);
    while (!bailed.player.grounded && bailed.player.vy > -8) stepWorld(bailed, hold({}));
    stepWorld(bailed, hold({ up: true, upPressed: true }));
    land(bailed);
    expect(bailed.player.bail).toBe(28);
    expect(bailed.score.jumpHeightTicks).toBeGreaterThan(0);
    expect(bailed.score.jumpHeight).toBeGreaterThan(1);
  });

  it("does not show height after a crash or after rolling off an edge", () => {
    const crashed = createWorld(1);
    ride(crashed, 30);
    jump(crashed);
    crashed.player.y = -8;
    stepWorld(crashed, hold({}));
    expect(crashed.crashTicks).toBeGreaterThan(0);
    expect(crashed.score.jumpHeightTicks).toBe(0);

    const rolled = createWorld(1);
    rolled.started = true;
    rolled.player.x = 69.4;
    rolled.player.y = 5.68;
    rolled.player.speed = 10;
    rolled.player.vx = 10;
    rolled.player.grounded = true;
    for (let i = 0; i < 80; i++) {
      stepWorld(rolled, hold({ accel: true }));
      if (rolled.player.grounded && i > 8) break;
    }
    expect(rolled.crashTicks).toBe(0);
    expect(rolled.player.grounded).toBe(true);
    expect(rolled.score.jumpHeightTicks).toBe(0);
    expect(rolled.player.combo).not.toContain("OLLIE");
    expect(rolled.player.lastTrick).not.toContain("OLLIE");
  });

  it("rolling off the ramp does not show OLLIE or the previous trick", () => {
    const world = createWorld(1);
    ride(world, 30);
    jump(world, true);
    stepWorld(world, hold({ up: true, upPressed: true }));
    ride(world, 18, {});
    land(world);
    expect(world.player.lastTrick).toContain("KICKFLIP");
    world.player.x = 69.4;
    world.player.y = 5.68;
    world.player.speed = 10;
    world.player.vx = 10;
    world.player.grounded = true;
    let sawAir = false;
    for (let i = 0; i < 80; i++) {
      stepWorld(world, hold({ accel: true }));
      if (!world.player.grounded) {
        sawAir = true;
        expect(world.player.combo).toBe("");
      }
      if (world.player.grounded && sawAir) break;
    }
    expect(sawAir).toBe(true);
    expect(world.player.combo).toBe("");
  });
});

describe("movement", () => {
  it("stays tick for tick the same when no air arrow is pressed", () => {
    const world = createWorld(1);
    const samples: number[] = [];
    for (let i = 0; i < 400; i++) {
      const jump = i === 40 || i === 120 || i === 200;
      stepWorld(world, hold({ accel: true, jump, jumpPressed: jump, pop: i === 120 }));
      samples.push(world.player.x, world.player.y, world.player.vx, world.player.vy, world.player.speed);
    }
    expect(world.player.x).toBe(73.96231079101562);
    expect(world.player.y).toBe(6.0282392501831055);
    expect(samples).toHaveLength(2000);
  });
});

describe("air arrows", () => {
  it("left and right start heelflip and shove-it, and do not steer", () => {
    const still = createWorld(1);
    const turned = createWorld(1);
    ride(still, 40);
    ride(turned, 40);
    jump(still);
    jump(turned);
    const vx = turned.player.vx;
    stepWorld(still, hold({}));
    stepWorld(turned, hold({ right: true, rightPressed: true }));
    expect(channelTrick(turned.score, "yaw")).toBe("shove-it");
    expect(turned.player.vx).toBeCloseTo(still.player.vx, 5);
    expect(turned.player.vx).toBeLessThanOrEqual(vx + 0.01);
    stepWorld(still, hold({}));
    stepWorld(turned, hold({ left: true, leftPressed: true }));
    expect(channelTrick(turned.score, "roll")).toBeNull();
    expect(channelTrick(turned.score, "yaw")).toBe("shove-it");
  });

  it("A and D still steer in the air", () => {
    const coast = createWorld(1);
    const push = createWorld(1);
    ride(coast, 40);
    ride(push, 40);
    jump(coast);
    jump(push);
    for (let i = 0; i < 8; i++) {
      stepWorld(coast, hold({}));
      stepWorld(push, hold({ keyAccel: true, accel: true }));
    }
    expect(push.player.vx).toBeGreaterThan(coast.player.vx + 0.05);
  });
});

import { EMPTY_INPUT } from "@skate2die/protocol";
import { GREY_BOX_LEVEL, hashWorld, Level } from "@skate2die/sim";
import { describe, expect, it } from "vitest";
import { newRide, runCommand } from "../command.ts";
import { poseOf } from "../rider-pose.ts";
import { WildRider } from "../testing.ts";
import { ByteReader, ByteWriter } from "./bytes.ts";
import { decodeCommands, encodeCommands } from "./command-packet.ts";
import { type Data, readDelta, writeDelta } from "./delta.ts";
import { decodeSnapshot, encodeSnapshot } from "./snapshot.ts";

/** Every kind of state a level script can have. */
const SCRIPTED = Level.parse({
  format: 1,
  id: "scripted",
  name: "Scripted",
  spawnX: 2,
  terrain: [[{ x: 0, y: 1 }, { x: 60, y: 6 }], [{ x: 66, y: 4 }, { x: 400, y: 1 }]],
  elements: [
    { id: "a", type: "boost-pad", x: 12, y: 2, props: {}, behaviours: [] },
    { id: "b", type: "bouncy-pad", x: 20, y: 2.67, props: {}, behaviours: [{ type: "vanish-on-contact", props: { seconds: 1 } }] },
    { id: "c", type: "grapple-hook", x: 63, y: 12, props: {}, behaviours: [{ type: "patrol", props: { right: 3, up: 1, seconds: 2 } }] },
    { id: "d", type: "cone", x: 90, y: 3.7, props: {}, behaviours: [{ type: "launch-on-contact", props: {} }] },
  ],
});

function roundTrip(base: Data, value: Data): Data {
  const out = new ByteWriter();
  writeDelta(out, base, value);
  const input = new ByteReader(out.finish());
  const result = readDelta(input, base);
  expect(input.remaining).toBe(0);
  return result;
}

describe("snapshot", () => {
  it.each([["long course", GREY_BOX_LEVEL], ["scripted level", SCRIPTED]])("carries a whole ride exactly: %s", (_, level) => {
    const base = newRide(level);
    const untouched = hashWorld(base);
    for (const seed of [1, 2, 3]) {
      const rider = new WildRider(seed);
      let world = newRide(level);
      for (let tick = 0; tick < 3000; tick++) {
        world = runCommand(world, rider.next(world), level);
        const packet = encodeSnapshot({ tick, acknowledged: tick + 1, world, rivals: [] }, base);
        const received = decodeSnapshot(packet, base);
        expect(received).toMatchObject({ tick, acknowledged: tick + 1 });
        expect(hashWorld(received.world)).toBe(hashWorld(world));
        if (tick % 50 === 0) expect(received.world).toEqual(world);
      }
    }
    expect(hashWorld(base)).toBe(untouched);
  });

  it("carries what others look like, the rope included", () => {
    const rider = new WildRider(4);
    const seen = new Set<string>();
    let world = newRide(SCRIPTED);
    for (let tick = 0; tick < 6000; tick++) {
      world = runCommand(world, rider.next(world), SCRIPTED);
      const pose = poseOf(world, SCRIPTED);
      const base = newRide(SCRIPTED);
      const [rival] = decodeSnapshot(encodeSnapshot({ tick, acknowledged: 0, world, rivals: [{ seat: 7, pose }] }, base), base).rivals;
      expect(rival!.seat).toBe(7);
      expect(rival!.pose.trick).toEqual(pose.trick);
      expect(rival!.pose.x).toBe(pose.x);
      expect(rival!.pose.boardSpin).toBeCloseTo(pose.boardSpin, 3);
      expect(rival!.pose.boardShove).toBeCloseTo(pose.boardShove, 1);
      expect(rival!.pose.vy).toBeCloseTo(pose.vy, 1);
      expect(rival!.pose.rope.anchor === null).toBe(pose.rope.anchor === null);
      if (pose.rope.anchor) {
        expect(rival!.pose.rope.anchor!.x).toBeCloseTo(pose.rope.anchor.x, 4);
        seen.add("rope");
      }
      seen.add(pose.trick.text);
    }
    expect([...seen]).toEqual(expect.arrayContaining(["rope", "BAIL", "CRASH", "OLLIE + KICKFLIP"]));
  });
});

describe("delta", () => {
  it("handles every kind of value and change of shape", () => {
    const base = { a: 0, b: { c: [1, 2], d: null, e: {} }, f: "x", g: false, h: [], i: 1 };
    const values = [0, -0, 1, -1, 127, 128, 2 ** 32 - 1, 2 ** 32, -(2 ** 40), 0.1, Math.fround(0.1), 1e300];
    for (const a of values) {
      const value = { a, b: { c: [1, 5], d: "kickflip", e: { grab: 2 } }, f: "żółw", g: true, h: [{ id: "x", value: 0.3 }], i: 1 };
      expect(roundTrip(base, value)).toEqual(value);
    }
    expect(roundTrip(base, base)).toEqual(base);
  });

  it("finds a change behind many unchanged values", () => {
    const base = Array.from({ length: 900 }, (_, i) => i);
    for (const at of [0, 13, 14, 15, 16, 143, 899]) {
      const value = base.with(at, -5);
      expect(roundTrip(base, value)).toEqual(value);
    }
  });
});

describe("command packet", () => {
  it("carries every key and the restart", () => {
    const keys = Object.keys(EMPTY_INPUT);
    const commands = [
      { input: EMPTY_INPUT, restart: true },
      ...keys.map((key) => ({ input: { ...EMPTY_INPUT, [key]: true }, restart: false })),
    ];
    expect(decodeCommands(encodeCommands({ first: 4_000_000_000, commands }))).toEqual({ first: 4_000_000_000, commands });
  });

  it("refuses what no client sends", () => {
    const command = { input: EMPTY_INPUT, restart: false };
    const tooMany = encodeCommands({ first: 1, commands: Array.from({ length: 33 }, () => command) });
    const cutOff = encodeCommands({ first: 1, commands: [command] }).subarray(0, 5);
    for (const packet of [new Uint8Array(), new Uint8Array(4), cutOff, tooMany, encodeCommands({ first: 0, commands: [command] })]) {
      expect(() => decodeCommands(packet)).toThrow(RangeError);
    }
  });
});

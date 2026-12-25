import { EMPTY_INPUT } from "@skate2die/protocol";
import { GREY_BOX_LEVEL, hashWorld } from "@skate2die/sim";
import { describe, expect, it } from "vitest";
import { type LinkQuality, Rehearsal } from "./testing.ts";

const MINUTE = 64 * 60;
const IDLE = { next: () => ({ input: EMPTY_INPUT, restart: false }) };

/** One way, so the round trip is twice as long. */
const LINKS: [string, LinkQuality][] = [
  ["40 ms", { delay: 20 }],
  ["40 ms with jitter, in order like WebSocket", { delay: 16, jitter: 8, keepsOrder: true }],
  ["100 ms with jitter, in order like WebSocket", { delay: 42, jitter: 16, keepsOrder: true }],
  ["40 ms with jitter, 5% lost, out of order", { delay: 16, jitter: 40, loss: 0.05 }],
  ["100 ms with jitter, 10% lost, out of order", { delay: 40, jitter: 40, loss: 0.1 }],
];

describe("prediction", () => {
  it.each(LINKS)("is never corrected at %s", (_, link) => {
    const rehearsal = new Rehearsal(GREY_BOX_LEVEL, 2, link);
    rehearsal.run(2 * MINUTE);
    for (const player of rehearsal.players) {
      expect(player.corrections).toEqual([]);
      expect(player.client.world.player.x).not.toBe(GREY_BOX_LEVEL.spawnX);
    }
  });

  it("answers a key in the same tick, however far the server is", () => {
    const rehearsal = new Rehearsal(GREY_BOX_LEVEL, 1, { delay: 400 });
    const { client } = rehearsal.players[0]!;
    const input = { ...EMPTY_INPUT, jump: true, jumpPressed: true };
    client.step({ input, restart: false });
    expect(client.world.player.grounded).toBe(false);
  });

  it("returns to the server's ride after half a second of silence, and the server keeps no old commands", () => {
    const rehearsal = new Rehearsal(GREY_BOX_LEVEL, 1, { delay: 20, jitter: 5 });
    const player = rehearsal.players[0]!;
    rehearsal.run(300);
    player.up.isCut = player.down.isCut = true;
    rehearsal.run(32);
    expect(player.corrections).toEqual([]);
    player.up.isCut = player.down.isCut = false;
    rehearsal.run(64);
    expect(player.corrections.length).toBeGreaterThan(0);

    player.corrections.length = 0;
    rehearsal.run(MINUTE);
    expect(player.corrections).toEqual([]);

    player.driver = null;
    rehearsal.run(5);
    expect(hashWorld(rehearsal.server.worldOf(0))).toBe(hashWorld(player.client.world));
  });

  it("stops riding when the server is silent for a second, and goes on when it is back", () => {
    const rehearsal = new Rehearsal(GREY_BOX_LEVEL, 1, { delay: 20 });
    const { client, up, down } = rehearsal.players[0]!;
    rehearsal.run(100);
    up.isCut = true;
    rehearsal.run(10);
    down.isCut = true;
    rehearsal.run(80);
    expect(client.isStuck).toBe(true);
    const { tick } = client.world;
    rehearsal.run(64);
    expect(client.world.tick).toBe(tick);

    up.isCut = down.isCut = false;
    rehearsal.run(64);
    expect(client.isStuck).toBe(false);
  });

  it("ignores a snapshot that comes after a newer one", () => {
    const { server, players } = new Rehearsal(GREY_BOX_LEVEL, 1, { delay: 0 });
    const { client } = players[0]!;
    server.receive(0, client.step({ input: { ...EMPTY_INPUT, accel: true }, restart: false }));
    const old = server.snapshotFor(0);
    server.tick();
    const fresh = server.snapshotFor(0);
    client.receive(fresh, 20);
    const after = hashWorld(client.world);
    expect(client.receive(old, 30)).toBe(0);
    expect(hashWorld(client.world)).toBe(after);
  });

  it("slides to the right place after a small correction instead of jumping", () => {
    const { server, players } = new Rehearsal(GREY_BOX_LEVEL, 1, { delay: 0 });
    const { client } = players[0]!;
    for (let i = 0; i < 20; i++) client.step({ input: { ...EMPTY_INPUT, accel: true }, restart: false });
    const shown = client.world.player.x;
    const lost = client.step({ input: EMPTY_INPUT, restart: false });
    server.receive(0, lost.slice(0, 4 + 3 * 12));
    for (let i = 0; i < 40; i++) server.tick();

    const distance = client.receive(server.snapshotFor(0), 1000);
    expect(distance).toBeGreaterThan(0);
    expect(client.world.player.x + client.easing(1000).x).toBeCloseTo(shown, 1);
    expect(Math.abs(client.easing(1100).x)).toBeLessThan(distance * 0.3);
    expect(client.easing(2000).x).toBeCloseTo(0, 5);
  });
});

describe("other riders", () => {
  it.each(LINKS)("move smoothly and close to the truth at %s", (_, link) => {
    const rehearsal = new Rehearsal(GREY_BOX_LEVEL, 2, link);
    const [me, other] = rehearsal.players as [typeof rehearsal.players[0], typeof rehearsal.players[0]];
    me.driver = IDLE;
    const truth: number[] = [];
    const shown: { x: number; crashed: boolean }[] = [];
    rehearsal.run(MINUTE, () => {
      truth.push(rehearsal.server.worldOf(other.seat).player.x);
      const pose = me.client.rivals(rehearsal.now)[0]?.pose;
      if (pose) shown.push(pose);
    });

    const steps = shown.slice(1).map(({ x }, i) => Math.abs(x - shown[i]!.x));
    // 25 m/s is 0.39 m a tick. Longer steps are respawns and restarts, which jump on purpose.
    const jerks = steps.filter((step) => step > 0.75 && step < 3);
    expect(jerks.length).toBeLessThanOrEqual(3);

    const behind = Math.ceil((link.delay + (link.jitter ?? 0)) / 15.625) + 4;
    const last = shown.at(-1)!.x;
    expect(Math.min(...truth.slice(-behind - 2).map((x) => Math.abs(x - last)))).toBeLessThan(0.4);
  });

  it("disappear when they leave", () => {
    const rehearsal = new Rehearsal(GREY_BOX_LEVEL, 2, { delay: 20 });
    rehearsal.run(64);
    const [me, other] = rehearsal.players;
    expect(me!.client.rivals(rehearsal.now)).toHaveLength(1);
    rehearsal.server.leave(other!.seat);
    rehearsal.players.pop();
    rehearsal.run(10);
    expect(me!.client.rivals(rehearsal.now)).toEqual([]);
  });

  it("do not touch each other: a ride is the same with and without company", () => {
    const alone = new Rehearsal(GREY_BOX_LEVEL, 1, { delay: 20 });
    const together = new Rehearsal(GREY_BOX_LEVEL, 2, { delay: 20 });
    alone.run(1000);
    together.run(1000);
    expect(hashWorld(together.server.worldOf(0))).toBe(hashWorld(alone.server.worldOf(0)));
  });
});

import { Client, type Room } from "@colyseus/sdk";
import { COURSE_ROOM, gameVersion, MESSAGE, REFUSAL, type Roster } from "@skate2die/netcode";
import { encodeCommands } from "../../../packages/netcode/src/wire/command-packet.ts";
import { EMPTY_INPUT } from "@skate2die/protocol";
import { GREY_BOX_LEVEL } from "@skate2die/sim";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type GameServer, startGameServer } from "./game-server.ts";

const VERSION = gameVersion(GREY_BOX_LEVEL);
const ROLL = { first: 1, commands: [{ input: { ...EMPTY_INPUT, accel: true }, restart: false }] };

let server: GameServer;
const rooms: Room[] = [];

beforeEach(async () => {
  server = await startGameServer({ host: "127.0.0.1", port: 0 });
});

afterEach(async () => {
  await Promise.all(rooms.splice(0).map((room) => room.leave()));
  await server.stop();
});

async function join(version = VERSION): Promise<Room> {
  const room = await new Client(`http://127.0.0.1:${server.port}`).join(COURSE_ROOM, { version });
  room.onMessage(MESSAGE.roster, () => {});
  rooms.push(room);
  return room;
}

/** The first roster that `fits`. */
function rosterWhere(room: Room, fits: (roster: Roster) => boolean): Promise<Roster> {
  return new Promise((resolve) => {
    const stop = room.onMessage(MESSAGE.roster, (roster: Roster) => {
      if (!fits(roster)) return;
      stop();
      resolve(roster);
    });
  });
}

function refusal(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (error: { code?: number }) => error.code,
  );
}

describe("course room", () => {
  it("seats two players in the same room, tells each who they are, and turns a third away", async () => {
    const first = await join();
    const firstSees = rosterWhere(first, ({ riders }) => riders.length === 2);
    const second = await join();

    expect(first.roomId).toBe(second.roomId);
    expect(await firstSees).toMatchObject({ you: 0, riders: [{ seat: 0, name: "Player 1" }, { seat: 1, name: "Player 2" }] });
    expect(await rosterWhere(second, () => true)).toMatchObject({ you: 1 });
    expect(await refusal(join())).toBe(REFUSAL.full);
  });

  it("turns away another version of the game", async () => {
    expect(await refusal(join("3-old"))).toBe(REFUSAL.otherVersion);
    await join();
  });

  it("carries commands to the ride and snapshots back", async () => {
    const room = await join();
    const snapshot = new Promise<number>((resolve) =>
      room.onMessage(MESSAGE.ride, (bytes: Uint8Array) => resolve(bytes.byteLength)),
    );
    room.sendBytes(MESSAGE.ride, encodeCommands(ROLL));
    expect(await snapshot).toBeGreaterThan(0);
  });

  it("frees the seat when a player leaves, and tells the other", async () => {
    const first = await join();
    const second = await join();
    const alone = rosterWhere(first, ({ riders }) => riders.length === 1);
    await second.leave();
    expect((await alone).riders).toHaveLength(1);
    await join();
  });

  it("keeps the seat of a player who lost the connection, and gives it back", async () => {
    const first = await join();
    const second = await join();
    second.reconnection.minUptime = 0;
    const lost = rosterWhere(first, ({ riders }) => riders[1]?.connected === false);
    second.connection.close();
    expect((await lost).riders[1]).toMatchObject({ connected: false });

    const back = new Promise<void>((resolve) => second.onReconnect(resolve));
    await back;
    expect(second.reconnection.isReconnecting).toBe(false);
    expect(await refusal(join())).toBe(REFUSAL.full);
  });

  it("kicks a player who sends a broken packet", async () => {
    const room = await join();
    const left = new Promise<number>((resolve) => room.onLeave(resolve));
    room.sendBytes(MESSAGE.ride, new Uint8Array([1, 2]));
    await left;
    await join();
    await join();
  });
});

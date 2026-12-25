import type { AddressInfo } from "node:net";
import { matchMaker, Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { COURSE_ROOM } from "@skate2die/netcode";
import { CourseRoom } from "./course-room.ts";

/** A player whose computer answers none of three pings in a row has lost the connection. */
const PING_INTERVAL_MS = 1000;
const PING_RETRIES = 3;

export type GameServer = {
  readonly port: number;
  stop(): Promise<void>;
};

/** Port 0 takes any free one. */
export async function startGameServer({ host, port }: { host: string; port: number }): Promise<GameServer> {
  const transport = new WebSocketTransport({ pingInterval: PING_INTERVAL_MS, pingMaxRetries: PING_RETRIES });
  const server = new Server({ greet: false, transport });
  server.define(COURSE_ROOM, CourseRoom);
  await server.listen(port, host);
  await matchMaker.createRoom(COURSE_ROOM, {});
  return {
    port: (transport.server!.address() as AddressInfo).port,
    stop: () => server.gracefullyShutdown(false),
  };
}

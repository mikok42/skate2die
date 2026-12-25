import type { Room } from "@colyseus/sdk";
import {
  type Connection,
  type ConnectionListener,
  COURSE_ROOM,
  JoinError,
  MESSAGE,
  REFUSAL,
  type Refusal,
  type Roster,
} from "@skate2die/netcode";

/** Without a snapshot for this long, the line counts as broken even if the socket has not noticed. */
const SILENCE_MS = 3000;
/** How the SDK tries to get back in: at once, then every second or so, for about 15 s, as long as the server keeps the seat. */
const RECONNECTION = { minUptime: 0, minDelay: 250, maxDelay: 1000, maxRetries: 15 };

/**
 * Joins the shared ride. The SDK loads only now, so that a player who never chooses multiplayer never downloads it.
 * Throws a `JoinError` that says why.
 */
export async function joinCourse(url: string, version: string, listener: ConnectionListener): Promise<Connection> {
  const { Client, CloseCode, MatchMakeError } = await import("@colyseus/sdk");
  let room: Room;
  try {
    room = await new Client(url).join(COURSE_ROOM, { version });
  } catch (error) {
    throw new JoinError(refusalOf(error, MatchMakeError), { cause: error });
  }
  Object.assign(room.reconnection, RECONNECTION);

  let isOver = false;
  let lastPacket = performance.now();
  const watchdog = setInterval(() => {
    if (performance.now() - lastPacket > SILENCE_MS && room.connection.isOpen) {
      room.connection.close(CloseCode.MAY_TRY_RECONNECT);
    }
  }, SILENCE_MS / 3);
  const end = (): void => {
    isOver = true;
    clearInterval(watchdog);
  };

  room.onMessage(MESSAGE.ride, (packet: Uint8Array) => {
    lastPacket = performance.now();
    if (!isOver) listener.onPacket(packet);
  });
  room.onMessage(MESSAGE.roster, (roster: Roster) => {
    if (!isOver) listener.onRoster(roster);
  });
  room.onDrop(() => {
    lastPacket = performance.now();
    if (!isOver) listener.onDrop();
  });
  room.onReconnect(() => {
    if (!isOver) listener.onRestore();
  });
  room.onLeave(() => {
    if (isOver) return;
    end();
    listener.onLost();
  });

  return {
    send(packet) {
      // Packets repeat every command the server has not confirmed, so one lost while the line is down costs nothing.
      if (room.connection.isOpen) room.sendBytes(MESSAGE.ride, packet);
    },
    ping(report) {
      if (room.connection.isOpen) room.ping(report);
    },
    leave() {
      end();
      void room.leave();
    },
  };
}

function refusalOf(error: unknown, MatchMakeError: typeof import("@colyseus/sdk").MatchMakeError): Refusal {
  if (!(error instanceof MatchMakeError)) return "unreachable";
  const refusal = (Object.keys(REFUSAL) as (keyof typeof REFUSAL)[]).find((name) => REFUSAL[name] === error.code);
  return refusal ?? "unreachable";
}

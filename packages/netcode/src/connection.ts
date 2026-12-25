import { PROTOCOL_VERSION } from "@skate2die/protocol";
import { type Level, serializeLevel } from "@skate2die/sim";

/** The players in a room, as one of them sees it. */
export type Roster = {
  readonly you: number;
  readonly riders: readonly RosterEntry[];
};

export type RosterEntry = {
  readonly seat: number;
  readonly name: string;
  /** False while the server keeps the seat for a player who lost the connection. */
  readonly connected: boolean;
};

/**
 * A player's line to the server. The game knows only this, so another transport is one more implementation.
 * Packets may get lost, come twice or in another order; the netcode copes with all of it.
 */
export interface Connection {
  send(packet: Uint8Array): void;
  /** Measures the round trip in milliseconds. */
  ping(report: (ms: number) => void): void;
  /** Leaves for good. The listener hears nothing more. */
  leave(): void;
}

export interface ConnectionListener {
  onPacket(packet: Uint8Array): void;
  onRoster(roster: Roster): void;
  /** The line broke. The connection tries to restore it on its own. */
  onDrop(): void;
  onRestore(): void;
  /** The line is gone for good. */
  onLost(): void;
}

/** Why the server did not let a player in. The numbers travel over the network. */
export const REFUSAL = { full: 4601, otherVersion: 4602 } as const;
export type Refusal = keyof typeof REFUSAL | "unreachable";

export class JoinError extends Error {
  readonly reason: Refusal;

  constructor(reason: Refusal, options?: ErrorOptions) {
    super(`Could not join: ${reason}`, options);
    this.name = "JoinError";
    this.reason = reason;
  }
}

export type JoinOptions = { readonly version: string };

/** Equal only when both sides run the same rules on the same level. */
export function gameVersion(level: Level): string {
  let hash = 2166136261;
  for (const letter of serializeLevel(level.data)) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  return `${PROTOCOL_VERSION}-${(hash >>> 0).toString(16)}`;
}

/** The names of the room and of the messages in it. A ride message is a command packet or a snapshot. */
export const COURSE_ROOM = "course";
export const MESSAGE = { ride: "ride", roster: "roster" } as const;

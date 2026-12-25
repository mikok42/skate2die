import { TICK_DT, TICK_HZ } from "@skate2die/content";

export const TICK_MS = TICK_DT * 1000;

/** The server sends a snapshot every this many ticks: 32 a second. */
export const SNAPSHOT_TICKS = 2;

/** The most commands in one packet: half a second. */
export const MAX_PACKET_COMMANDS = TICK_HZ / 2;

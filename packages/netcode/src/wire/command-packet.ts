import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import type { RideCommand } from "../command.ts";
import { MAX_PACKET_COMMANDS } from "../timing.ts";
import { ByteReader, ByteWriter } from "./bytes.ts";

const KEYS = Object.keys(EMPTY_INPUT) as (keyof Input)[];
const RESTART_BIT = 1 << KEYS.length;
const COMMAND_BYTES = 3;

/** Commands in a row. The first one has the number `first`, and numbers start from 1. */
export type CommandPacket = {
  readonly first: number;
  readonly commands: readonly RideCommand[];
};

export function encodeCommands({ first, commands }: CommandPacket): Uint8Array<ArrayBuffer> {
  const out = new ByteWriter();
  out.u32(first);
  for (const command of commands) out.u24(toBits(command));
  return out.finish();
}

/** Throws a RangeError on anything a real client would not send. */
export function decodeCommands(bytes: Uint8Array): CommandPacket {
  const input = new ByteReader(bytes);
  const first = input.u32();
  const count = input.remaining / COMMAND_BYTES;
  if (!Number.isInteger(count) || count < 1 || count > MAX_PACKET_COMMANDS || first < 1) {
    throw new RangeError("Not a command packet");
  }
  return { first, commands: Array.from({ length: count }, () => fromBits(input.u24())) };
}

function toBits({ input, restart }: RideCommand): number {
  return KEYS.reduce((bits, key, i) => (input[key] ? bits | (1 << i) : bits), restart ? RESTART_BIT : 0);
}

function fromBits(bits: number): RideCommand {
  const input = { ...EMPTY_INPUT };
  KEYS.forEach((key, i) => (input[key] = (bits & (1 << i)) !== 0));
  return { input, restart: (bits & RESTART_BIT) !== 0 };
}

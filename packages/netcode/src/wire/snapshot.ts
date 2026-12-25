import type { World } from "@skate2die/sim";
import { readPose, type RiderPose, writePose } from "../rider-pose.ts";
import { ByteReader, ByteWriter } from "./bytes.ts";
import { readDelta, writeDelta } from "./delta.ts";

export type Rival = { readonly seat: number; readonly pose: RiderPose };

/** What the server tells one player. Each snapshot stands on its own, so a lost one needs no repeat. */
export type Snapshot = {
  /** The server's tick. */
  readonly tick: number;
  /** The number of the last command the server has counted in `world`. */
  readonly acknowledged: number;
  /** The player's own ride, complete. */
  readonly world: World;
  /** Everyone else, only as far as drawing needs. */
  readonly rivals: readonly Rival[];
};

/** `base` is a ride that both sides have: a new one on the same level. */
export function encodeSnapshot({ tick, acknowledged, world, rivals }: Snapshot, base: World): Uint8Array<ArrayBuffer> {
  const out = new ByteWriter();
  out.u32(tick);
  out.u32(acknowledged);
  writeDelta(out, base, world);
  out.u8(rivals.length);
  for (const { seat, pose } of rivals) {
    out.u8(seat);
    writePose(out, pose);
  }
  return out.finish();
}

export function decodeSnapshot(bytes: Uint8Array, base: World): Snapshot {
  const input = new ByteReader(bytes);
  return {
    tick: input.u32(),
    acknowledged: input.u32(),
    world: readDelta(input, base),
    rivals: Array.from({ length: input.u8() }, () => ({ seat: input.u8(), pose: readPose(input) })),
  };
}

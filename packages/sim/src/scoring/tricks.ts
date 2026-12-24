import { Grab } from "./grab.ts";
import { Heelflip } from "./heelflip.ts";
import { Kickflip } from "./kickflip.ts";
import { ShoveIt } from "./shove-it.ts";
import type { Trick, TrickId } from "./trick.ts";

const TRICKS: readonly Trick[] = [new Kickflip(), new Heelflip(), new ShoveIt(), new Grab()];

const BY_ID = new Map(TRICKS.map((trick) => [trick.id, trick]));

export function trickById(id: TrickId): Trick {
  const trick = BY_ID.get(id);
  if (!trick) throw new Error(`unknown trick ${id}`);
  return trick;
}

export function allTricks(): readonly Trick[] {
  return TRICKS;
}

export type { Trick, TrickChannel, TrickId, TrickPose, UnfinishedLanding } from "./trick.ts";

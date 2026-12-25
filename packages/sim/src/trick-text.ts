import type { World } from "./types.ts";

/** What a rider is doing or has just done, for the screen. */
export function trickText(w: World): { text: string; bail: boolean } {
  const p = w.player;
  if (w.crashTicks > 0) return { text: "CRASH", bail: true };
  if (w.finished) return { text: "FINISH", bail: false };
  if (p.bail > 0) return { text: "BAIL", bail: true };
  if (!p.grounded) return { text: p.combo, bail: false };
  if (p.lastTrick && p.trickAge < 90) return { text: p.lastTrick, bail: p.lastTrick === "BAIL" };
  return { text: "", bail: false };
}

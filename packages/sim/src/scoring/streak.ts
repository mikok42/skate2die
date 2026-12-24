/** Tunable streak rules. One place, so the numbers can change without hunting. */
export const STREAK_WINDOW_TICKS = 256;
export const STREAK_STEP = 0.25;
export const STREAK_CAP = 4;

/** ×1 for the first clean trick, then +0.25 each, never above the cap. */
export function streakMultiplier(streak: number): number {
  if (streak <= 0) return 1;
  const grown = 1 + STREAK_STEP * (streak - 1);
  return grown < STREAK_CAP ? grown : STREAK_CAP;
}

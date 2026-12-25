import type { Input } from "@skate2die/protocol";
import { scoreModel, type ScoreModelId } from "./models.ts";
import { STREAK_WINDOW_TICKS, streakMultiplier } from "./streak.ts";
import { trickById, type TrickChannel, type TrickId } from "./tricks.ts";

export { STREAK_CAP, STREAK_STEP, STREAK_WINDOW_TICKS, streakMultiplier } from "./streak.ts";
export const OLLIE_POINTS = 10;
export const HIGH_OLLIE_POINTS = 30;
/** World units are already metres: the board is drawn at 42 px per metre. */
export const JUMP_HEIGHT_SCALE = 1;
export const TRICK_BUFFER_TICKS = 6;
export const OVERLAP_SCALE = 1.5;
const FLASH_TICKS = 48;
const HEIGHT_TICKS = 90;
const CHANNELS: readonly TrickChannel[] = ["roll", "yaw", "hands"];

export type ArrowName = "up" | "down" | "left" | "right";

export type ScoredEntry = {
  id: TrickId;
  name: string;
  value: number;
  startTick: number;
  overlapped: boolean;
};

export type ChannelRun = {
  id: TrickId | null;
  tick: number;
  startTick: number;
  overlapped: boolean;
  buffer: TrickId | null;
};

/** Serializable scoring state. Plain JSON. */
export type ScoreState = {
  model: ScoreModelId;
  total: number;
  pendingOllie: number;
  highOllie: boolean;
  takeoffY: number;
  peakY: number;
  jumped: boolean;
  jumpHeight: number;
  jumpHeightTicks: number;
  entries: ScoredEntry[];
  repeats: Partial<Record<TrickId, number>>;
  channels: Record<TrickChannel, ChannelRun>;
  flightTick: number;
  locked: Record<ArrowName, boolean>;
  streak: number;
  streakLeft: number;
  streakLostTicks: number;
  flash: "banked" | "lost" | "streak" | "";
  flashTicks: number;
  flashAmount: number;
  poseFlip: number;
  poseShove: number;
  poseGrab: number;
};

export function createScore(model: ScoreModelId = "variety"): ScoreState {
  return {
    model,
    total: 0,
    pendingOllie: 0,
    highOllie: false,
    takeoffY: 0,
    peakY: 0,
    jumped: false,
    jumpHeight: 0,
    jumpHeightTicks: 0,
    entries: [],
    repeats: {},
    channels: emptyChannels(),
    flightTick: 0,
    locked: { up: false, down: false, left: false, right: false },
    streak: 0,
    streakLeft: 0,
    streakLostTicks: 0,
    flash: "",
    flashTicks: 0,
    flashAmount: 0,
    poseFlip: 0,
    poseShove: 0,
    poseGrab: 0,
  };
}

export function cloneScore(score: ScoreState): ScoreState {
  return {
    ...score,
    entries: score.entries.map((entry) => ({ ...entry })),
    repeats: { ...score.repeats },
    channels: {
      roll: { ...score.channels.roll },
      yaw: { ...score.channels.yaw },
      hands: { ...score.channels.hands },
    },
    locked: { ...score.locked },
  };
}

export function pendingScore(score: ScoreState): {
  total: number;
  multiplier: number;
  bonus: number;
  tricks: number;
  streak: number;
  streakMultiplier: number;
} {
  const ordered = [...score.entries].sort((a, b) => a.startTick - b.startTick);
  const breakdown = scoreModel(score.model).score(ordered);
  const streak = score.streak + score.entries.length;
  const streakScale = streakMultiplier(streak);
  return {
    tricks: breakdown.tricks,
    multiplier: breakdown.multiplier,
    bonus: breakdown.bonus,
    streak,
    streakMultiplier: streakScale,
    total: breakdown.total * streakScale + score.pendingOllie,
  };
}

export function noteTakeoff(score: ScoreState, input: Input, ollie: boolean, y: number, popped: boolean): void {
  score.locked = {
    up: input.up,
    down: input.grab,
    left: input.left,
    right: input.right,
  };
  score.channels = emptyChannels();
  score.flightTick = 0;
  if (ollie) {
    score.highOllie = popped;
    score.pendingOllie += popped ? HIGH_OLLIE_POINTS : OLLIE_POINTS;
    score.jumped = true;
    score.takeoffY = y;
    score.peakY = y;
  }
  clearPose(score);
}

export function notePeak(score: ScoreState, y: number): void {
  if (score.jumped && y > score.peakY) score.peakY = y;
}

export function noteHighOllie(score: ScoreState): void {
  if (!score.jumped || score.highOllie) return;
  score.highOllie = true;
  if (score.pendingOllie >= OLLIE_POINTS) score.pendingOllie += HIGH_OLLIE_POINTS - OLLIE_POINTS;
}

export function releaseLocks(score: ScoreState, input: Input): void {
  if (!input.up) score.locked.up = false;
  if (!input.grab) score.locked.down = false;
  if (!input.left) score.locked.left = false;
  if (!input.right) score.locked.right = false;
}

export function tickAirTricks(score: ScoreState, input: Input): void {
  releaseLocks(score, input);
  score.flightTick += 1;
  for (const id of pressedTricks(score, input)) startOrBuffer(score, id);
  for (const channel of CHANNELS) advance(score, channel, input);
  markOverlaps(score);
  blendPoses(score);
}

/** True when a trick is still unfinished at touchdown, so the landing bails. */
export function unfinishedLandingBails(score: ScoreState): boolean {
  return unfinishedAtTouchdown(score);
}

export function landCombo(score: ScoreState, bailed: boolean): void {
  const failed = unfinishedAtTouchdown(score) || bailed;
  if (score.jumped) showHeight(score);
  if (failed) {
    loseFlight(score);
    return;
  }
  for (const channel of CHANNELS) {
    const run = score.channels[channel];
    if (!run.id) continue;
    const trick = trickById(run.id);
    if (trick.held && run.tick >= trick.duration) award(score, run);
    score.channels[channel] = emptyRun();
  }
  clearPose(score);
  const gained = score.entries.length;
  bank(score);
  if (gained > 0) score.streak += gained;
  score.highOllie = false;
}

/** Counts the 4 s gap and the flash. A trick still in the air holds the timer. */
export function tickScore(score: ScoreState): void {
  if (score.flashTicks > 0) score.flashTicks -= 1;
  if (score.streakLostTicks > 0) score.streakLostTicks -= 1;
  if (score.jumpHeightTicks > 0) score.jumpHeightTicks -= 1;
  if (score.streakLeft <= 0 || trickInProgress(score)) return;
  score.streakLeft -= 1;
  if (score.streakLeft === 0) endStreak(score);
}

export function loseCombo(score: ScoreState): void {
  score.jumpHeightTicks = 0;
  score.jumped = false;
  loseFlight(score);
}

export function bank(score: ScoreState): void {
  const pending = pendingScore(score).total;
  if (pending <= 0) return;
  const amount = Math.round(pending);
  score.total += amount;
  score.entries = [];
  score.pendingOllie = 0;
  score.highOllie = false;
  showFlash(score, "banked", amount);
}

/** Names in start order. Overlapping tricks are marked with a star. */
export function comboLabel(score: ScoreState, ollie: boolean): string {
  const parts: { startTick: number; text: string }[] = [];
  if (ollie || score.pendingOllie > 0) parts.push({ startTick: 0, text: score.highOllie ? "HIGH OLLIE" : "OLLIE" });
  for (const entry of score.entries) {
    parts.push({ startTick: entry.startTick, text: mark(entry.name, entry.overlapped) });
  }
  for (const channel of CHANNELS) {
    const run = score.channels[channel];
    if (!run.id) continue;
    parts.push({ startTick: run.startTick, text: mark(trickById(run.id).name, run.overlapped) });
  }
  parts.sort((a, b) => a.startTick - b.startTick);
  return parts.map((part) => part.text.toUpperCase()).join(" + ");
}

export function channelTrick(score: ScoreState, channel: TrickChannel): TrickId | null {
  return score.channels[channel].id;
}

function pressedTricks(score: ScoreState, input: Input): TrickId[] {
  const ids: TrickId[] = [];
  const kickflipChord =
    (input.jumpPressed && input.up) || (input.jump && input.upPressed);
  if ((input.upPressed && !score.locked.up) || kickflipChord) ids.push("kickflip");
  if (input.leftPressed && !score.locked.left) ids.push("heelflip");
  if (input.rightPressed && !score.locked.right) ids.push("shove-it");
  if (input.grabPressed && !score.locked.down) ids.push("grab");
  return ids;
}

function startOrBuffer(score: ScoreState, id: TrickId): void {
  const trick = trickById(id);
  if (boardTurnBusy(score, trick.channel)) return;
  const run = score.channels[trick.channel];
  if (!run.id) {
    begin(score, trick.channel, id);
    return;
  }
  if (run.id === id) return;
  const current = trickById(run.id);
  const remaining = current.held ? TRICK_BUFFER_TICKS : current.duration - run.tick;
  if (remaining <= TRICK_BUFFER_TICKS) run.buffer = id;
}

function advance(score: ScoreState, channel: TrickChannel, input: Input): void {
  const run = score.channels[channel];
  if (!run.id) return;
  const trick = trickById(run.id);
  if (trick.held) {
    if (!input.grab) {
      if (run.tick >= trick.duration) award(score, run);
      finish(score, channel);
      return;
    }
    run.tick += 1;
    return;
  }
  run.tick += 1;
  if (run.tick >= trick.duration) {
    award(score, run);
    finish(score, channel);
  }
}

function begin(score: ScoreState, channel: TrickChannel, id: TrickId): void {
  score.channels[channel] = {
    id,
    tick: 0,
    startTick: score.flightTick,
    overlapped: false,
    buffer: null,
  };
}

function finish(score: ScoreState, channel: TrickChannel): void {
  const next = score.channels[channel].buffer;
  score.channels[channel] = emptyRun();
  if (next) begin(score, channel, next);
}

function markOverlaps(score: ScoreState): void {
  const live = CHANNELS.map((channel) => score.channels[channel]).filter((run) => run.id);
  if (live.length < 2) return;
  for (const run of live) run.overlapped = true;
}

function award(score: ScoreState, run: ChannelRun): void {
  if (!run.id) return;
  const seen = score.repeats[run.id] ?? 0;
  const trick = trickById(run.id);
  const scaled = trick.basePoints * (run.overlapped ? OVERLAP_SCALE : 1);
  score.entries.push({
    id: run.id,
    name: trick.name,
    value: scaled / 2 ** seen,
    startTick: run.startTick,
    overlapped: run.overlapped,
  });
  score.repeats[run.id] = seen + 1;
  score.streakLeft = STREAK_WINDOW_TICKS;
}

function loseFlight(score: ScoreState): void {
  const lost = pendingScore(score).total;
  const hadStreak = score.streak > 0 || score.entries.length > 0 || score.streakLeft > 0;
  score.entries = [];
  score.pendingOllie = 0;
  score.highOllie = false;
  score.channels = emptyChannels();
  clearPose(score);
  if (lost > 0) showFlash(score, "lost", lost);
  if (hadStreak) endStreak(score);
}

function showHeight(score: ScoreState): void {
  const metres = (score.peakY - score.takeoffY) * JUMP_HEIGHT_SCALE;
  score.jumpHeight = Math.round(metres * 10) / 10;
  score.jumpHeightTicks = HEIGHT_TICKS;
  score.jumped = false;
}

function unfinishedAtTouchdown(score: ScoreState): boolean {
  for (const channel of CHANNELS) {
    const run = score.channels[channel];
    if (!run.id) continue;
    const trick = trickById(run.id);
    if (!trick.held || run.tick < trick.duration) return true;
  }
  return false;
}

function trickInProgress(score: ScoreState): boolean {
  return CHANNELS.some((channel) => score.channels[channel].id !== null);
}

/** A kickflip or heelflip cannot turn with a shove-it. A grab still can. */
function boardTurnBusy(score: ScoreState, channel: TrickChannel): boolean {
  if (channel === "hands") return false;
  const other = channel === "roll" ? "yaw" : "roll";
  return score.channels[other].id !== null;
}

function endStreak(score: ScoreState): void {
  const had = score.streak > 0 || score.streakLeft > 0;
  score.streak = 0;
  score.streakLeft = 0;
  score.repeats = {};
  if (had) {
    score.streakLostTicks = FLASH_TICKS;
    if (score.flash !== "lost") showFlash(score, "streak", 0);
  }
}

function blendPoses(score: ScoreState): void {
  clearPose(score);
  for (const channel of CHANNELS) {
    const run = score.channels[channel];
    if (!run.id) continue;
    const trick = trickById(run.id);
    const pose = trick.pose(Math.min(1, run.tick / trick.duration));
    score.poseFlip += pose.flip;
    score.poseShove += pose.shove;
    score.poseGrab += pose.grab;
  }
}

function mark(name: string, overlapped: boolean): string {
  return overlapped ? `${name}*` : name;
}

function emptyChannels(): Record<TrickChannel, ChannelRun> {
  return { roll: emptyRun(), yaw: emptyRun(), hands: emptyRun() };
}

function emptyRun(): ChannelRun {
  return { id: null, tick: 0, startTick: 0, overlapped: false, buffer: null };
}

function clearPose(score: ScoreState): void {
  score.poseFlip = 0;
  score.poseShove = 0;
  score.poseGrab = 0;
}

function showFlash(score: ScoreState, flash: "banked" | "lost" | "streak", amount: number): void {
  score.flash = flash;
  score.flashTicks = FLASH_TICKS;
  score.flashAmount = amount;
}

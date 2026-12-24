import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { createWorld, prngNext, stepWorld, type World } from "./index.ts";

/**
 * Digests of whole rides, re-recorded after air Up started a kickflip spin.
 * Positions, crashes and finishes stayed the same; the digest includes board spin.
 * A change here means the course or the physics plays differently. Re-record only when that is intended.
 */
const RECORDED = [
  "2dbc8948 crashes=16 finish=0 x=300.00",
  "4a83501 crashes=13 finish=0 x=113.16",
  "797e043d crashes=16 finish=0 x=140.41",
  "d3dd2638 crashes=14 finish=0 x=81.37",
  "c96cb5a7 crashes=13 finish=0 x=110.81",
  "1f58a56f crashes=15 finish=0 x=85.17",
  "407a6751 crashes=14 finish=0 x=107.80",
  "b8f22e0 crashes=15 finish=0 x=83.40",
  "de8fb071 crashes=14 finish=0 x=122.05",
  "b34ad922 crashes=9 finish=3662 x=418.06",
  "c2ea8c31 crashes=15 finish=0 x=300.09",
  "1a8ba029 crashes=7 finish=3103 x=418.11",
  "a6fa7c3f crashes=18 finish=0 x=140.06",
  "1735b9ed crashes=20 finish=0 x=350.01",
  "c6e495e7 crashes=5 finish=2037 x=418.15",
  "5a9604f7 crashes=4 finish=1787 x=418.28",
  "ead9c98e crashes=9 finish=3262 x=418.21",
  "d17e672d crashes=16 finish=0 x=377.87",
  "9794c627 crashes=6 finish=2155 x=418.21",
  "4b0653d crashes=6 finish=1651 x=418.00",
  "c2fa88ff crashes=5 finish=1763 x=418.13",
  "48cdfe31 crashes=0 finish=195 x=418.04",
  "5837766a crashes=0 finish=247 x=418.09",
  "48cdfe31 crashes=0 finish=195 x=418.04",
  "b941c2c4 crashes=0 finish=292 x=418.10",
];

const TICKS = 64 * 75;
/** Starting points, each with the checkpoint a rider would have reached by then. */
const STARTS = [
  [3, 3],
  [85, 80],
  [145, 138],
  [222, 216],
  [305, 300],
  [390, 388],
] as const;
const POP_GAPS = [108, 206, 276, 368];
const OBSTACLES = [164, 182.2, 236, 250, 318, 330, 342.5];

/** A careful bot finishes the course; a sloppy one misses jumps, brakes, rolls back and does tricks. */
class Bot {
  private rng: number;
  private readonly sloppy: boolean;
  private mood: Partial<Input> = {};
  private moodTicks = 0;

  constructor(seed: number, sloppy: boolean) {
    this.rng = seed;
    this.sloppy = sloppy;
  }

  private chance(probability: number): boolean {
    const next = prngNext(this.rng);
    this.rng = next.state;
    return next.value < probability;
  }

  input(world: World): Input {
    const p = world.player;
    if (this.moodTicks > 0) this.moodTicks -= 1;
    else if (this.sloppy) this.changeMood();

    const atGap = POP_GAPS.some((x) => p.x > x - 1.15 && p.x < x);
    const atObstacle = OBSTACLES.some((x) => p.x > x - 6.2 && p.x < x - 4.4);
    const jump = p.grounded && ((atGap && this.keepsFocus(0.95)) || (atObstacle && this.keepsFocus(0.4)));
    return { ...EMPTY_INPUT, accel: true, ...this.mood, jump, jumpPressed: jump, pop: jump && atGap };
  }

  private keepsFocus(probability: number): boolean {
    return !this.sloppy || this.chance(probability);
  }

  private changeMood(): void {
    this.moodTicks = 20;
    if (this.chance(0.04)) this.mood = { accel: false, reverse: true };
    else if (this.chance(0.04)) this.mood = { accel: false, brake: true };
    else if (this.chance(0.1)) this.mood = { grab: true };
    else if (this.chance(0.1)) this.mood = { up: true };
    else this.mood = {};
  }
}

function digest(hash: number, world: World): number {
  const p = world.player;
  const numbers = Float32Array.of(
    p.x,
    p.y,
    p.vx,
    p.vy,
    p.speed,
    p.boardSpin,
    p.bail,
    world.crashTicks,
    world.runTicks,
    world.finishTicks,
  );
  let h = hash;
  for (const byte of new Uint8Array(numbers.buffer)) h = Math.imul(h ^ byte, 16777619);
  return h >>> 0;
}

function ride(seed: number, startX: number, checkpoint: number, sloppy = true): string {
  const world = createWorld(seed);
  world.player.x = startX;
  world.respawnX = checkpoint;
  const bot = new Bot(seed, sloppy);
  let hash = 2166136261;
  let crashes = 0;
  for (let i = 0; i < TICKS; i++) {
    const wasDown = world.crashTicks > 0;
    stepWorld(world, bot.input(world));
    if (!wasDown && world.crashTicks > 0) crashes += 1;
    hash = digest(hash, world);
  }
  return `${hash.toString(16)} crashes=${crashes} finish=${world.finishTicks} x=${world.player.x.toFixed(2)}`;
}

describe("grey-box course replays", () => {
  it("plays tick for tick like the recorded course", () => {
    const sloppy = STARTS.flatMap(([startX, checkpoint]) =>
      [101, 2002, 30003, 400004].map((seed) => ride(seed, startX, checkpoint)),
    );
    expect([ride(1, 3, 3, false), ...sloppy]).toEqual(RECORDED);
  });
});

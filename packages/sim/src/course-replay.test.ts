import { describe, expect, it } from "vitest";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { createWorld, prngNext, stepWorld, type World } from "./index.ts";

/**
 * Digests of whole rides, recorded on the hard-coded course in 57272e5, before it became a level file.
 * A change here means the course or the physics plays differently. Re-record only when that is intended.
 */
const RECORDED = [
  "784d5bfd crashes=0 finish=1689 x=418.11",
  "9093d0a2 crashes=14 finish=0 x=121.86",
  "434638d6 crashes=17 finish=0 x=138.06",
  "653a82d8 crashes=14 finish=0 x=84.66",
  "f9dd9160 crashes=14 finish=0 x=121.12",
  "4693c1 crashes=15 finish=0 x=83.09",
  "867ada3d crashes=14 finish=0 x=115.40",
  "d7bd3c4d crashes=15 finish=0 x=93.41",
  "a084ed73 crashes=15 finish=0 x=122.01",
  "e59f3a40 crashes=18 finish=0 x=164.22",
  "ec4a2efc crashes=19 finish=0 x=142.30",
  "5763256d crashes=19 finish=0 x=156.60",
  "94778c75 crashes=18 finish=0 x=138.99",
  "b11fdfdc crashes=28 finish=0 x=237.45",
  "b354af65 crashes=25 finish=0 x=317.79",
  "296c2585 crashes=28 finish=0 x=237.19",
  "126d4571 crashes=24 finish=0 x=233.84",
  "3cac5718 crashes=18 finish=3603 x=418.07",
  "410d3100 crashes=28 finish=0 x=317.79",
  "d03c1936 crashes=28 finish=0 x=301.93",
  "b528e25f crashes=27 finish=0 x=301.82",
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

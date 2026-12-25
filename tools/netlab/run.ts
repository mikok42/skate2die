import { Client, type Room } from "@colyseus/sdk";
import { COURSE_ROOM, gameVersion, MESSAGE, RideClient, type Roster, TICK_MS } from "@skate2die/netcode";
import { EMPTY_INPUT } from "@skate2die/protocol";
import { GREY_BOX_LEVEL } from "@skate2die/sim";
import { tickTimes } from "../../apps/server/src/course-room.ts";
import { startGameServer } from "../../apps/server/src/game-server.ts";
import { WildRider } from "../../packages/netcode/src/testing.ts";
import { type Delay, DelayProxy } from "./delay-proxy.ts";

const SECONDS = Number(process.env.SECONDS_PER_RUN ?? 60);
/** Snapshots come every second tick, so a rival is drawn from poses this far apart at most. */
const VERSION = gameVersion(GREY_BOX_LEVEL);

type Sample = { at: number; x: number; y: number };

class Bot {
  readonly client = new RideClient(GREY_BOX_LEVEL);
  readonly rider: WildRider;
  readonly corrections: number[] = [];
  readonly truth: Sample[] = [];
  readonly shown: Sample[] = [];
  bytesUp = 0;
  bytesDown = 0;
  snapshots = 0;
  room: Room | null = null;
  #timer: NodeJS.Timeout | null = null;
  #nextTick = 0;

  constructor(seed: number) {
    this.rider = new WildRider(seed);
  }

  async join(port: number): Promise<void> {
    const room = await new Client(`http://127.0.0.1:${port}`).join(COURSE_ROOM, { version: VERSION });
    this.room = room;
    room.reconnection.minUptime = 0;
    room.onMessage(MESSAGE.roster, (_: Roster) => {});
    room.onMessage(MESSAGE.ride, (packet: Uint8Array) => {
      const now = performance.now();
      this.bytesDown += packet.byteLength;
      this.snapshots += 1;
      const distance = this.client.receive(packet, now);
      if (distance > 0) this.corrections.push(distance);
      this.truth.push({ at: now, x: this.client.world.player.x, y: this.client.world.player.y });
      const rival = this.client.rivals(now)[0];
      if (rival) this.shown.push({ at: now, x: rival.pose.x, y: rival.pose.y });
    });
  }

  ride(): void {
    this.#nextTick = performance.now();
    const loop = (): void => {
      const now = performance.now();
      while (this.#nextTick <= now) {
        this.#nextTick += TICK_MS;
        if (this.client.isStuck) continue;
        const packet = this.client.step(this.rider.next(this.client.world));
        this.bytesUp += packet.byteLength;
        if (this.room?.connection.isOpen) this.room.sendBytes(MESSAGE.ride, packet);
      }
      this.#timer = setTimeout(loop, Math.max(0, this.#nextTick - performance.now()));
    };
    loop();
  }

  stop(): void {
    if (this.#timer) clearTimeout(this.#timer);
  }
}

function percentile(values: readonly number[], share: number): number {
  if (values.length === 0) return 0;
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]!;
}

/** How far in the past the rival is drawn: the delay that best lines the shown path up with the true one. */
function displayDelay(shown: readonly Sample[], truth: readonly Sample[]): number {
  let best = { delay: 0, error: Number.POSITIVE_INFINITY };
  for (let delay = 0; delay <= 400; delay += 5) {
    let error = 0;
    let count = 0;
    for (const sample of shown) {
      const at = sample.at - delay;
      const i = truth.findIndex((t) => t.at >= at);
      if (i <= 0) continue;
      const a = truth[i - 1]!;
      const b = truth[i]!;
      if (Math.hypot(b.x - a.x, b.y - a.y) > 3) continue;
      const t = (at - a.at) / Math.max(1e-6, b.at - a.at);
      error += Math.hypot(sample.x - (a.x + (b.x - a.x) * t), sample.y - (a.y + (b.y - a.y) * t));
      count += 1;
    }
    if (count > 0 && error / count < best.error) best = { delay, error: error / count };
  }
  return best.delay;
}

async function run(delay: Delay): Promise<void> {
  const server = await startGameServer({ host: "127.0.0.1", port: 0 });
  const proxy = new DelayProxy({ host: "127.0.0.1", port: server.port }, () => delay);
  await proxy.listen(0 + 2600 + delay.roundTripMs);
  const bots = [new Bot(1), new Bot(2)];
  for (const bot of bots) await bot.join(2600 + delay.roundTripMs);
  await new Promise((resolve) => setTimeout(resolve, 500));
  tickTimes.length = 0;
  for (const bot of bots) {
    bot.corrections.length = 0;
    bot.bytesUp = bot.bytesDown = bot.snapshots = 0;
    bot.truth.length = bot.shown.length = 0;
    bot.ride();
  }
  await new Promise((resolve) => setTimeout(resolve, SECONDS * 1000));
  for (const bot of bots) bot.stop();

  const corrections = bots.flatMap((bot) => bot.corrections);
  const ticks = bots.reduce((sum, bot) => sum + bot.snapshots, 0) / bots.length / SECONDS;
  console.log(`\n== ${delay.roundTripMs} ms round trip, jitter up to ${delay.jitterMs} ms each way, ${SECONDS} s ==`);
  console.log(`corrections: ${corrections.length} (${(corrections.length / SECONDS / bots.length).toFixed(2)} per player per second)`);
  if (corrections.length > 0) {
    console.log(
      `correction size: median ${percentile(corrections, 0.5).toFixed(3)} m, p95 ${percentile(corrections, 0.95).toFixed(3)} m, max ${Math.max(...corrections).toFixed(3)} m`,
    );
  }
  for (const [i, bot] of bots.entries()) {
    console.log(
      `player ${i + 1}: up ${((bot.bytesUp * 8) / SECONDS / 1000).toFixed(1)} kbit/s, down ${((bot.bytesDown * 8) / SECONDS / 1000).toFixed(1)} kbit/s, ${ticks.toFixed(1)} snapshots/s`,
    );
  }
  console.log(`server tick: p50 ${percentile(tickTimes, 0.5).toFixed(3)} ms, p99 ${percentile(tickTimes, 0.99).toFixed(3)} ms, max ${Math.max(...tickTimes).toFixed(3)} ms`);
  console.log(`rival shown ${displayDelay(bots[0]!.shown, bots[1]!.truth)} ms in the past`);

  for (const bot of bots) await bot.room?.leave();
  proxy.close();
  await server.stop();
}

await run({ roundTripMs: 40, jitterMs: 8 });
await run({ roundTripMs: 100, jitterMs: 15 });
process.exit(0);

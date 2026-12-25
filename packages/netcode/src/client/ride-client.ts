import { TICK_HZ } from "@skate2die/content";
import type { Level, World } from "@skate2die/sim";
import { newRide, type RideCommand } from "../command.ts";
import { encodeCommands } from "../wire/command-packet.ts";
import { decodeSnapshot, type Rival } from "../wire/snapshot.ts";
import { CorrectionEasing } from "./correction-easing.ts";
import { PlaybackClock } from "./playback-clock.ts";
import { type Offset, Prediction } from "./prediction.ts";
import { RivalTrack } from "./rival-track.ts";

/** Riding on for longer than this without a word from the server would only be undone later. */
const MAX_UNCONFIRMED = TICK_HZ;

/**
 * A shared ride as one player sees it: their own rider in the present, everyone else a moment ago.
 * Knows nothing of the network or the screen. `now` is always the same clock, in milliseconds.
 */
export class RideClient {
  readonly #start: World;
  readonly #prediction: Prediction;
  readonly #easing = new CorrectionEasing();
  readonly #clock = new PlaybackClock();
  readonly #rivals = new Map<number, RivalTrack>();
  #latestTick = -1;

  constructor(level: Level) {
    this.#start = newRide(level);
    this.#prediction = new Prediction(level);
  }

  get world(): Readonly<World> {
    return this.#prediction.world;
  }

  /** The server has been silent for so long that riding on makes no sense. */
  get isStuck(): boolean {
    return this.#prediction.unconfirmed >= MAX_UNCONFIRMED;
  }

  /**
   * Runs one tick at once and returns the packet for the server. While stuck, the ride stands still, but the packet
   * still has to go out: the server's answer to it is what sets the ride free.
   */
  step(command: RideCommand): Uint8Array<ArrayBuffer> {
    if (!this.isStuck) this.#prediction.step(command);
    return encodeCommands(this.#prediction.packet());
  }

  /** Returns how far the server's answer moved the rider, in metres. Zero means that the prediction was right. */
  receive(packet: Uint8Array, now: number): number {
    const { tick, acknowledged, world, rivals } = decodeSnapshot(packet, this.#start);
    if (tick <= this.#latestTick) return 0;
    this.#latestTick = tick;
    this.#clock.arrived(tick, now);
    this.#follow(rivals, tick);

    const correction = this.#prediction.reconcile(acknowledged, world);
    const distance = Math.hypot(correction.x, correction.y);
    if (distance > 0) this.#easing.add(correction, now);
    return distance;
  }

  /** How far from `world` to draw the player's own rider, so that a correction slides instead of jumping. */
  easing(now: number): Offset {
    return this.#easing.at(now);
  }

  /** Everyone else, at the moment the picture shows them. */
  rivals(now: number): Rival[] {
    const tick = this.#clock.read(now);
    return tick === null ? [] : [...this.#rivals].map(([seat, track]) => ({ seat, pose: track.at(tick) }));
  }

  #follow(rivals: readonly Rival[], tick: number): void {
    for (const seat of this.#rivals.keys()) {
      if (!rivals.some((rival) => rival.seat === seat)) this.#rivals.delete(seat);
    }
    for (const { seat, pose } of rivals) {
      if (!this.#rivals.has(seat)) this.#rivals.set(seat, new RivalTrack());
      this.#rivals.get(seat)!.add(tick, pose);
    }
  }
}

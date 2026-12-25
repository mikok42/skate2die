import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { type Level, prngNext, type World } from "@skate2die/sim";
import { RideClient } from "./client/ride-client.ts";
import type { RideCommand } from "./command.ts";
import { RideServer } from "./server/ride-server.ts";
import { TICK_MS } from "./timing.ts";

export class Random {
  #state: number;

  constructor(seed: number) {
    this.#state = seed;
  }

  next(): number {
    const { state, value } = prngNext(this.#state);
    this.#state = state;
    return value;
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }
}

/** How one direction of a connection behaves. Times in milliseconds, `loss` as a share. */
export type LinkQuality = {
  readonly delay: number;
  readonly jitter?: number;
  readonly loss?: number;
  /** Like TCP and WebSocket. Otherwise a fast packet overtakes a slow one. */
  readonly keepsOrder?: boolean;
};

/** One direction of a pretended network. */
export class Link {
  quality: LinkQuality;
  /** Loses everything while true. */
  isCut = false;
  readonly #random: Random;
  #inTransit: { readonly due: number; readonly packet: Uint8Array }[] = [];
  #lastDue = 0;

  constructor(quality: LinkQuality, random: Random) {
    this.quality = quality;
    this.#random = random;
  }

  send(packet: Uint8Array, now: number): void {
    const { delay, jitter = 0, loss = 0, keepsOrder = false } = this.quality;
    const arrival = now + delay + jitter * this.#random.next();
    const due = keepsOrder ? Math.max(this.#lastDue, arrival) : arrival;
    if (this.isCut || this.#random.chance(loss)) return;
    this.#lastDue = due;
    this.#inTransit.push({ due, packet });
  }

  arrivals(now: number): Uint8Array[] {
    const arrived = this.#inTransit.filter(({ due }) => due <= now).sort((a, b) => a.due - b.due);
    this.#inTransit = this.#inTransit.filter(({ due }) => due > now);
    return arrived.map(({ packet }) => packet);
  }
}

/** Rides on with jumps, tricks, ropes, brakes and a restart now and then, the same way for the same seed. */
export class WildRider {
  readonly #random: Random;
  #held: Partial<Input> = {};
  #ticksLeft = 0;

  constructor(seed: number) {
    this.#random = new Random(seed);
  }

  next(world: Readonly<World>): RideCommand {
    const before = this.#held;
    if (this.#ticksLeft-- <= 0) this.#changeKeys(world.player.grounded);
    const { jump = false, up = false, grab = false, left = false, right = false } = this.#held;
    return {
      input: {
        ...EMPTY_INPUT,
        accel: true,
        ...this.#held,
        jumpPressed: jump && !before.jump,
        upPressed: up && !before.up,
        grabPressed: grab && !before.grab,
        leftPressed: left && !before.left,
        rightPressed: right && !before.right,
        pop: jump && !before.jump && this.#random.chance(0.5),
      },
      restart: this.#random.chance(0.0002),
    };
  }

  #changeKeys(grounded: boolean): void {
    this.#ticksLeft = 4 + Math.floor(this.#random.next() * 14);
    const choices: Partial<Input>[] = grounded
      ? [{}, {}, { jump: true }, { jump: true }, { grab: true }, { accel: false, brake: true }]
      : [{ rope: true }, { rope: true }, { up: true }, { left: true }, { right: true }, { grab: true }, {}];
    this.#held = choices[Math.floor(this.#random.next() * choices.length)]!;
  }
}

/** A server and its players on a pretended network with a pretended clock. Runs the same way every time. */
export class Rehearsal {
  readonly server: RideServer;
  readonly players: Player[];
  now = 0;

  constructor(level: Level, players: number, up: LinkQuality, down: LinkQuality = up, seed = 1) {
    this.server = new RideServer(level);
    this.players = Array.from({ length: players }, (_, seat) => {
      this.server.join(seat);
      return new Player(level, seat, up, down, seed * 100 + seat);
    });
  }

  /** `everyTick` runs after each server tick. */
  run(ticks: number, everyTick: () => void = () => {}): void {
    for (let i = 0; i < ticks; i++) {
      for (const player of this.players) player.ride(this.now);
      this.now += TICK_MS / 2;
      for (const player of this.players) {
        for (const packet of player.up.arrivals(this.now)) this.server.receive(player.seat, packet);
      }
      this.server.tick();
      if (this.server.isSnapshotDue) {
        for (const player of this.players) player.down.send(this.server.snapshotFor(player.seat), this.now);
      }
      this.now += TICK_MS / 2;
      everyTick();
    }
  }
}

export class Player {
  readonly client: RideClient;
  readonly seat: number;
  readonly up: Link;
  readonly down: Link;
  readonly corrections: number[] = [];
  /** Decides the next command. Null while the player does not ride at all. */
  driver: { next(world: Readonly<World>): RideCommand } | null;

  constructor(level: Level, seat: number, up: LinkQuality, down: LinkQuality, seed: number) {
    this.client = new RideClient(level);
    this.seat = seat;
    this.up = new Link(up, new Random(seed + 10));
    this.down = new Link(down, new Random(seed + 20));
    this.driver = new WildRider(seed);
  }

  ride(now: number): void {
    for (const packet of this.down.arrivals(now)) {
      const distance = this.client.receive(packet, now);
      if (distance > 0) this.corrections.push(distance);
    }
    if (this.driver) this.up.send(this.client.step(this.driver.next(this.client.world)), now);
  }
}

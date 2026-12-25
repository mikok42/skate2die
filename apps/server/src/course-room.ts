import { type Client, CloseCode, Room, ServerError } from "@colyseus/core";
import {
  gameVersion,
  type JoinOptions,
  MESSAGE,
  REFUSAL,
  RideServer,
  type Roster,
  type RosterEntry,
  TICK_MS,
} from "@skate2die/netcode";
import { GREY_BOX_LEVEL } from "@skate2die/sim";
import { TickLoop } from "./tick-loop.ts";

const SEATS = 2;
/** How long a player who lost the connection may come back to the same ride. */
const RECONNECT_SECONDS = 15;
/** A client sends 64 a second. After a hiccup, a few seconds' worth may come at once. */
const MAX_MESSAGES_PER_SECOND = 512;

/** How long the last ticks took, in milliseconds, for measuring. */
export const tickTimes: number[] = [];
const TICK_TIMES_KEPT = 64 * 60;

/** The one room everyone meets in. It puts players in seats and carries packets; the ride itself is `RideServer`. */
export class CourseRoom extends Room {
  override autoDispose = false;
  override patchRate = null;
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND;

  readonly #ride = new RideServer(GREY_BOX_LEVEL);
  readonly #version = gameVersion(GREY_BOX_LEVEL);
  readonly #loop = new TickLoop(TICK_MS, () => this.tick());
  /** By session, which stays the same when a player reconnects. */
  readonly #riders = new Map<string, RosterEntry>();

  override onCreate(): void {
    this.onMessageBytes(MESSAGE.ride, (client, packet: Uint8Array) => this.#receive(client, packet));
    this.#loop.start();
  }

  override onDispose(): void {
    this.#loop.stop();
  }

  override onJoin(client: Client, options?: Partial<JoinOptions>): void {
    if (options?.version !== this.#version) throw new ServerError(REFUSAL.otherVersion, "Another version of the game");
    const seat = this.#freeSeat();
    if (seat === null) throw new ServerError(REFUSAL.full, "The room is full");
    this.#ride.join(seat);
    this.#seat(client, { seat, name: `Player ${seat + 1}`, connected: true });
  }

  override onDrop(client: Client): void {
    const rider = this.#riders.get(client.sessionId);
    // A join that was refused never got a seat.
    if (!rider) return;
    this.allowReconnection(client, RECONNECT_SECONDS).catch(() => {});
    this.#seat(client, { ...rider, connected: false });
  }

  override onReconnect(client: Client): void {
    const rider = this.#riders.get(client.sessionId);
    if (rider) this.#seat(client, { ...rider, connected: true });
  }

  override onLeave(client: Client): void {
    const rider = this.#riders.get(client.sessionId);
    if (!rider) return;
    this.#ride.leave(rider.seat);
    this.#riders.delete(client.sessionId);
    this.#announce();
  }

  tick(): void {
    const started = performance.now();
    this.#ride.tick();
    if (this.#ride.isSnapshotDue) {
      for (const client of this.clients) {
        const rider = this.#riders.get(client.sessionId);
        if (rider) client.sendBytes(MESSAGE.ride, this.#ride.snapshotFor(rider.seat));
      }
    }
    tickTimes.push(performance.now() - started);
    if (tickTimes.length > TICK_TIMES_KEPT) tickTimes.shift();
  }

  #receive(client: Client, packet: Uint8Array): void {
    try {
      this.#ride.receive(this.#rider(client).seat, packet);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      // A kick is final: the seat is freed at once, with no time to reconnect.
      client.leave(CloseCode.CONSENTED);
    }
  }

  #seat(client: Client, rider: RosterEntry): void {
    this.#riders.set(client.sessionId, rider);
    this.#announce();
  }

  #announce(): void {
    const riders = [...this.#riders.values()].sort((a, b) => a.seat - b.seat);
    for (const client of this.clients) {
      const rider = this.#riders.get(client.sessionId);
      if (rider) client.send(MESSAGE.roster, { you: rider.seat, riders } satisfies Roster);
    }
  }

  #rider(client: Client): RosterEntry {
    const rider = this.#riders.get(client.sessionId);
    if (!rider) throw new Error(`Session ${client.sessionId} has no seat`);
    return rider;
  }

  #freeSeat(): number | null {
    const taken = new Set([...this.#riders.values()].map(({ seat }) => seat));
    const free = Array.from({ length: SEATS }, (_, seat) => seat).find((seat) => !taken.has(seat));
    return free ?? null;
  }
}

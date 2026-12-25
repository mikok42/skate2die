import { cloneWorld, type ElementState, type Level, lerp, Rope, stepWorld, type World } from "@skate2die/sim";
import {
  type Connection,
  type ConnectionListener,
  RideClient,
  type RiderPose,
  type Roster,
  type RosterEntry,
} from "@skate2die/netcode";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { type RideView, type RiderLook, type ShownRide } from "../ride.ts";
import { interpolateView, snapshotView } from "../view-state.ts";
import type { ViewState } from "../view-state.ts";

const PING_EVERY_MS = 1000;
const NOTICE_MS = 3000;

/** What the screen shows about the shared ride besides the riders themselves. */
export type OnlineStatus = {
  readonly riders: readonly (RosterEntry & { readonly isYou: boolean })[];
  readonly pingMs: number | null;
  readonly corrections: number;
  /** Something that needs the player's attention now. */
  readonly banner: string | null;
  /** Something that happened a moment ago. */
  readonly notice: string | null;
};

/**
 * A ride shared with others over a connection. The own rider answers the keys at once; the others are shown a moment
 * in the past, as the snapshots allow. Time never stops, not even while the menu is open.
 */
export class OnlineRide implements ConnectionListener, ShownRide {
  readonly isShared = true;
  readonly level: Level;
  readonly #client: RideClient;
  #connection: Connection | null = null;
  #roster: Roster | null = null;
  #input: Input = EMPTY_INPUT;
  #restart = false;
  #pingMs: number | null = null;
  #pingedAt = Number.NEGATIVE_INFINITY;
  #corrections = 0;
  #isDropped = false;
  #isLost = false;
  #notice: { text: string; until: number } | null = null;
  /** Called when the connection is gone for good. */
  whenLost: () => void = () => {};

  constructor(level: Level) {
    this.level = level;
    this.#client = new RideClient(level);
  }

  get world(): Readonly<World> {
    return this.#client.world;
  }

  /** The connection starts here, once the ride can hear it. */
  connect(connection: Connection): void {
    this.#connection = connection;
  }

  leave(): void {
    this.#connection?.leave();
    this.#connection = null;
  }

  restart(): void {
    this.#restart = true;
  }

  step(input: Input): void {
    const now = performance.now();
    this.#connection?.send(this.#client.step({ input, restart: this.#restart }));
    this.#input = input;
    this.#restart = false;
    if (now - this.#pingedAt >= PING_EVERY_MS) {
      this.#pingedAt = now;
      this.#connection?.ping((ms) => (this.#pingMs = ms));
    }
  }

  viewAhead(alpha: number): RideView {
    const now = this.#client.world;
    const next = cloneWorld(now);
    stepWorld(next, this.#input, this.level);
    const rider = interpolateView(
      snapshotView(now.player, new Rope(now, this.level), now.score.poseShove),
      snapshotView(next.player, new Rope(next, this.level), next.score.poseShove),
      alpha,
    );
    // A correction moves the rider at once; the picture catches up over a moment.
    const easing = this.#client.easing(performance.now());
    const rivals = this.#client
      .rivals(performance.now())
      .map(({ seat, pose }) => ({ ...this.#look(seat, viewOf(pose)), crashed: pose.crashed, trick: pose.trick }));
    return {
      rider: { ...rider, x: rider.x + easing.x, y: rider.y + easing.y },
      elements: interpolateElements(now.elements, next.elements, alpha),
      ropeHeld: this.#input.rope,
      others: rivals,
      you: this.#roster ? { seat: this.#roster.you, tag: this.#look(this.#roster.you, rider).tag } : null,
    };
  }

  status(): OnlineStatus {
    const you = this.#roster?.you;
    const riders = (this.#roster?.riders ?? []).map((rider) => ({ ...rider, isYou: rider.seat === you }));
    const notice = this.#notice && performance.now() < this.#notice.until ? this.#notice.text : null;
    return { riders, pingMs: this.#pingMs, corrections: this.#corrections, banner: this.#banner(), notice };
  }

  onPacket(packet: Uint8Array): void {
    if (this.#client.receive(packet, performance.now()) > 0) this.#corrections += 1;
  }

  onRoster(roster: Roster): void {
    const before = this.#roster?.riders ?? [];
    for (const rider of roster.riders) {
      if (rider.seat !== roster.you && !before.some(({ seat }) => seat === rider.seat)) this.#say(`${rider.name} joined`);
    }
    for (const rider of before) {
      if (rider.seat !== roster.you && !roster.riders.some(({ seat }) => seat === rider.seat)) this.#say(`${rider.name} left`);
    }
    this.#roster = roster;
  }

  onDrop(): void {
    this.#isDropped = true;
  }

  onRestore(): void {
    this.#isDropped = false;
    this.#say("Back in the ride");
  }

  onLost(): void {
    this.#isLost = true;
    this.whenLost();
  }

  #banner(): string | null {
    if (this.#isLost) return "Connection lost";
    if (this.#isDropped) return "Connection problem, reconnecting…";
    if (this.#client.isStuck) return "Waiting for the server…";
    return null;
  }

  #say(text: string): void {
    this.#notice = { text, until: performance.now() + NOTICE_MS };
  }

  #look(seat: number, view: ViewState): RiderLook {
    const entry = this.#roster?.riders.find((rider) => rider.seat === seat);
    const name = entry?.name ?? `Player ${seat + 1}`;
    return { seat, view, tag: entry?.connected === false ? `${name} (connection lost)` : name, crashed: false, trick: null };
  }
}

/** Another rider as the snapshots describe them. The rope's target is only for the rider who holds the key. */
export function viewOf(pose: RiderPose): ViewState {
  const { rope, trick: _, crashed: _crashed, ...rest } = pose;
  return { ...rest, rope: { ...rope, target: null } };
}

export function interpolateElements(now: readonly ElementState[], next: readonly ElementState[], alpha: number): ElementState[] {
  return now.map((state, i) => ({
    ...state,
    dx: lerp(state.dx, next[i]!.dx, alpha),
    dy: lerp(state.dy, next[i]!.dy, alpha),
  }));
}

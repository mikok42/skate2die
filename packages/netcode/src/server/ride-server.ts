import type { Level, World } from "@skate2die/sim";
import { newRide, runCommand } from "../command.ts";
import { poseOf } from "../rider-pose.ts";
import { SNAPSHOT_TICKS } from "../timing.ts";
import { decodeCommands } from "../wire/command-packet.ts";
import { encodeSnapshot } from "../wire/snapshot.ts";
import { CommandQueue } from "./command-queue.ts";

type ServerRider = { world: World; readonly commands: CommandQueue };

/**
 * A ride shared by several players, as the server sees it, and that is what counts. Knows nothing of the network:
 * packets go in and out as bytes.
 *
 * Every rider has a ride of their own, so they pass through each other. All of them move in `tick`, in the order of
 * their seats, which is the place for riders to meet later.
 */
export class RideServer {
  readonly level: Level;
  readonly #start: World;
  readonly #riders = new Map<number, ServerRider>();
  #tick = 0;

  constructor(level: Level) {
    this.level = level;
    this.#start = newRide(level);
  }

  get isSnapshotDue(): boolean {
    return this.#tick % SNAPSHOT_TICKS === 0;
  }

  join(seat: number): void {
    this.#riders.set(seat, { world: newRide(this.level), commands: new CommandQueue() });
  }

  leave(seat: number): void {
    this.#riders.delete(seat);
  }

  worldOf(seat: number): Readonly<World> {
    return this.#rider(seat).world;
  }

  /** Throws a RangeError on a broken packet. */
  receive(seat: number, packet: Uint8Array): void {
    this.#rider(seat).commands.receive(decodeCommands(packet));
  }

  tick(): void {
    for (const [, rider] of this.#inSeatOrder()) {
      for (const command of rider.commands.take()) rider.world = runCommand(rider.world, command, this.level);
    }
    this.#tick += 1;
  }

  snapshotFor(seat: number): Uint8Array<ArrayBuffer> {
    const { world, commands } = this.#rider(seat);
    const rivals = this.#inSeatOrder()
      .filter(([other]) => other !== seat)
      .map(([other, rider]) => ({ seat: other, pose: poseOf(rider.world, this.level) }));
    return encodeSnapshot({ tick: this.#tick, acknowledged: commands.acknowledged, world, rivals }, this.#start);
  }

  #inSeatOrder(): [number, ServerRider][] {
    return [...this.#riders].sort(([a], [b]) => a - b);
  }

  #rider(seat: number): ServerRider {
    const rider = this.#riders.get(seat);
    if (!rider) throw new Error(`Nobody rides in seat ${seat}`);
    return rider;
  }
}

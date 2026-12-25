import type { Level, World } from "@skate2die/sim";
import { newRide, type RideCommand, runCommand } from "../command.ts";
import { MAX_PACKET_COMMANDS } from "../timing.ts";
import type { CommandPacket } from "../wire/command-packet.ts";

export type Offset = { readonly x: number; readonly y: number };

/**
 * The player's own ride, ahead of the server. Every command counts at once. When the server's version comes, the
 * commands it has not seen yet run again on top of it, so the ride stays in the present and the server stays right.
 */
export class Prediction {
  readonly #level: Level;
  #world: World;
  #unconfirmed: RideCommand[] = [];
  #sent = 0;

  constructor(level: Level) {
    this.#level = level;
    this.#world = newRide(level);
  }

  get world(): Readonly<World> {
    return this.#world;
  }

  get unconfirmed(): number {
    return this.#unconfirmed.length;
  }

  step(command: RideCommand): void {
    this.#sent += 1;
    this.#unconfirmed.push(command);
    this.#world = runCommand(this.#world, command, this.#level);
  }

  /** The newest commands the server has not confirmed. Repeating them makes up for a lost packet. */
  packet(): CommandPacket {
    const commands = this.#unconfirmed.slice(-MAX_PACKET_COMMANDS);
    return { first: this.#sent - commands.length + 1, commands };
  }

  /** Takes over the server's version and returns how far that moved the rider. */
  reconcile(acknowledged: number, world: World): Offset {
    const { x, y } = this.#world.player;
    const waiting = Math.max(0, this.#sent - acknowledged);
    this.#unconfirmed.splice(0, this.#unconfirmed.length - waiting);
    this.#world = this.#unconfirmed.reduce((ride, command) => runCommand(ride, command, this.#level), world);
    return { x: this.#world.player.x - x, y: this.#world.player.y - y };
  }
}

import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import type { RideCommand } from "../command.ts";
import type { CommandPacket } from "../wire/command-packet.ts";

/** How long a rider waits for a late command before the server guesses it: 125 ms. */
export const PATIENCE_TICKS = 8;
/** How long a guess repeats the last keys before it lets go of all of them. */
export const GUESS_TICKS = 10;
/** Commands kept waiting so that an uneven connection does not make the rider stutter for others. */
export const SPARE_COMMANDS = 2;
/** A little above 1, so that a player whose clock runs slightly fast loses no commands. */
const CREDIT_PER_TICK = 1.001;

type Numbered = { readonly number: number; readonly command: RideCommand };

/**
 * One player's commands on their way into the simulation.
 *
 * A ride moves only when a command moves it, so a late command costs the player nothing: the rider waits a moment and
 * then catches up. The credit keeps that fair. It grows with the server's clock and every command costs one, so nobody
 * rides faster than time, however many commands they send.
 */
export class CommandQueue {
  #waiting: Numbered[] = [];
  #newest = 0;
  #acknowledged = 0;
  #credit = 0;
  #ticksWithoutCommand = 0;
  #lastInput: Input = EMPTY_INPUT;

  /** The last command that was used or given up. */
  get acknowledged(): number {
    return this.#acknowledged;
  }

  get length(): number {
    return this.#waiting.length;
  }

  /** Packets repeat commands and may come late or twice. Every command counts once, in order. */
  receive({ first, commands }: CommandPacket): void {
    commands.forEach((command, i) => {
      const number = first + i;
      if (number <= this.#newest) return;
      this.#newest = number;
      this.#waiting.push({ number, command });
    });
  }

  /** The commands for this tick: usually one, none while waiting for a late one, two while catching up. */
  take(): RideCommand[] {
    this.#credit = Math.min(PATIENCE_TICKS, this.#credit + CREDIT_PER_TICK);
    this.#dropUnaffordable();
    if (this.#waiting.length === 0) return this.#waitOrGuess();

    this.#ticksWithoutCommand = 0;
    const isBehind = this.#waiting.length > SPARE_COMMANDS && this.#credit >= 2;
    const taken = this.#waiting.splice(0, isBehind ? 2 : 1);
    this.#credit -= taken.length;
    this.#acknowledged = taken.at(-1)!.number;
    this.#lastInput = taken.at(-1)!.command.input;
    return taken.map(({ command }) => command);
  }

  /** The oldest commands go: after a long silence, the server has already guessed for that time. */
  #dropUnaffordable(): void {
    const surplus = this.#waiting.length - Math.floor(this.#credit) - SPARE_COMMANDS;
    if (surplus > 0) this.#acknowledged = this.#waiting.splice(0, surplus).at(-1)!.number;
  }

  #waitOrGuess(): RideCommand[] {
    this.#ticksWithoutCommand += 1;
    const guessed = this.#ticksWithoutCommand - PATIENCE_TICKS;
    if (guessed <= 0) return [];
    this.#credit -= 1;
    return [{ input: guessed <= GUESS_TICKS ? withoutPresses(this.#lastInput) : EMPTY_INPUT, restart: false }];
  }
}

function withoutPresses(input: Input): Input {
  return {
    ...input,
    jumpPressed: false,
    upPressed: false,
    grabPressed: false,
    leftPressed: false,
    rightPressed: false,
    pop: false,
  };
}

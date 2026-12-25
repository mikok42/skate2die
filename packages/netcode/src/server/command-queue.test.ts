import { EMPTY_INPUT } from "@skate2die/protocol";
import { describe, expect, it } from "vitest";
import type { RideCommand } from "../command.ts";
import { CommandQueue, GUESS_TICKS, PATIENCE_TICKS, SPARE_COMMANDS } from "./command-queue.ts";

const ROLL: RideCommand = { input: { ...EMPTY_INPUT, accel: true }, restart: false };
const JUMP: RideCommand = { input: { ...ROLL.input, jump: true, jumpPressed: true }, restart: false };

function packet(first: number, count: number, command = ROLL): { first: number; commands: RideCommand[] } {
  return { first, commands: Array.from({ length: count }, () => command) };
}

function take(queue: CommandQueue, ticks: number): number[] {
  return Array.from({ length: ticks }, () => queue.take().length);
}

describe("command queue", () => {
  it("uses each command once, whatever comes twice or late", () => {
    const queue = new CommandQueue();
    queue.receive(packet(1, 1));
    queue.receive(packet(1, 2));
    queue.receive(packet(1, 1));
    expect(take(queue, 4)).toEqual([1, 1, 0, 0]);
    expect(queue.acknowledged).toBe(2);
  });

  it("goes on after commands that never came", () => {
    const queue = new CommandQueue();
    queue.receive(packet(1, 1));
    queue.receive(packet(5, 1, JUMP));
    queue.receive(packet(2, 3));
    expect([queue.take(), queue.take()]).toEqual([[ROLL], [JUMP]]);
    expect(queue.acknowledged).toBe(5);
  });

  it("waits for a late command and catches up without losing any", () => {
    const queue = new CommandQueue();
    queue.receive(packet(1, 1));
    expect(take(queue, 1 + PATIENCE_TICKS)).toEqual([1, ...Array(PATIENCE_TICKS).fill(0)]);
    queue.receive(packet(2, PATIENCE_TICKS));
    const taken = take(queue, 8);
    expect(taken.reduce((sum, count) => sum + count)).toBe(PATIENCE_TICKS);
    expect(Math.max(...taken)).toBe(2);
    expect(queue.acknowledged).toBe(1 + PATIENCE_TICKS);
  });

  it("guesses after a long silence: first the held keys without new presses, then nothing", () => {
    const queue = new CommandQueue();
    queue.receive(packet(1, 1, JUMP));
    take(queue, 1 + PATIENCE_TICKS);
    const guesses = Array.from({ length: GUESS_TICKS + 1 }, () => queue.take());
    expect(guesses[0]).toEqual([{ input: { ...JUMP.input, jumpPressed: false }, restart: false }]);
    expect(guesses.at(-1)).toEqual([{ input: EMPTY_INPUT, restart: false }]);
    expect(queue.acknowledged).toBe(1);
  });

  it("drops commands it has already guessed, so that the delay does not stay", () => {
    const queue = new CommandQueue();
    take(queue, 40);
    queue.receive(packet(1, 40));
    let next = 41;
    for (let tick = 0; tick < 64; tick++) {
      queue.take();
      queue.receive(packet(next++, 1));
    }
    expect(queue.length).toBeLessThanOrEqual(SPARE_COMMANDS + 1);
    expect(next - 1 - queue.acknowledged).toBe(queue.length);
  });

  it("gives nobody more ticks than time has passed", () => {
    const queue = new CommandQueue();
    let next = 1;
    let used = 0;
    for (let tick = 0; tick < 6400; tick++) {
      queue.receive(packet(next, 3));
      next += 3;
      used += queue.take().length;
    }
    expect(used).toBeLessThanOrEqual(6400 * 1.001 + PATIENCE_TICKS);
  });
});

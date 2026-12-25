import type { Input } from "@skate2die/protocol";
import { createWorld, type Level, stepWorld, type World } from "@skate2die/sim";

/** Everything a player can ask for in one tick. The only thing a client ever sends. */
export type RideCommand = {
  readonly input: Input;
  /** Starts the ride over before the input counts. */
  readonly restart: boolean;
};

/** A new ride. Everyone in a shared ride is scored by the same model. */
export function newRide(level: Level): World {
  return createWorld(1, level, "variety");
}

/** Runs one tick. The server and the prediction both go through here, so they cannot drift apart. */
export function runCommand(world: World, { input, restart }: RideCommand, level: Level): World {
  const next = restart ? newRide(level) : world;
  stepWorld(next, input, level);
  return next;
}

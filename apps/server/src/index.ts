import { EMPTY_INPUT } from "@skate2die/protocol";
import { createWorld, hashWorld, stepWorld } from "@skate2die/sim";

/** Headless sim smoke check. Networking is not started in milestone 1. */
const world = createWorld(1);
for (let i = 0; i < 64; i++) {
  stepWorld(world, { ...EMPTY_INPUT, accel: true });
}
console.log(`skate2die sim tick=${world.tick} hash=${hashWorld(world)} x=${world.player.x.toFixed(3)}`);

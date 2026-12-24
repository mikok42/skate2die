import { TICK_HZ } from "@skate2die/content";
import { GREY_BOX_LEVEL } from "@skate2die/sim";
import { describe, expect, it } from "vitest";
import { Autopilot } from "./autopilot.ts";
import { Ride } from "./ride.ts";

describe("autopilot", () => {
  it("finishes the course and then starts over", () => {
    const autopilot = new Autopilot(GREY_BOX_LEVEL);
    const ride = new Ride(GREY_BOX_LEVEL);
    let hasFinished = false;
    for (let tick = 0; tick < 120 * TICK_HZ && !autopilot.restartPressed; tick++) {
      ride.step(autopilot.sample(0, ride.world));
      hasFinished ||= ride.world.finished;
    }
    expect(hasFinished).toBe(true);
    expect(autopilot.restartPressed).toBe(true);

    ride.restart();
    autopilot.sample(0, ride.world);
    expect(autopilot.restartPressed).toBe(false);
  });
});

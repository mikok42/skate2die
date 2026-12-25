import { describe, expect, it } from "vitest";
import { InputBuffer } from "./input.ts";

describe("input buffer", () => {
  it("keeps a short tap that starts and ends between ticks", () => {
    const buf = new InputBuffer();
    buf.sample(0);
    buf.push("jump", true, 4);
    buf.push("jump", false, 9);
    const input = buf.sample(16);
    expect(input.jumpPressed).toBe(true);
    expect(input.jump).toBe(true);
  });

  it("keeps jump held across ticks while Space stays down", () => {
    const buf = new InputBuffer();
    buf.sample(0);
    buf.push("jump", true, 4);
    const first = buf.sample(16);
    expect(first.jump).toBe(true);
    expect(first.jumpPressed).toBe(true);
    const second = buf.sample(32);
    expect(second.jump).toBe(true);
    expect(second.jumpPressed).toBe(false);
    buf.push("jump", false, 40);
    const third = buf.sample(48);
    expect(third.jump).toBe(false);
  });

  it("does not lose Arrow Up tap between ticks", () => {
    const buf = new InputBuffer();
    buf.sample(0);
    buf.push("up", true, 3);
    buf.push("up", false, 7);
    const input = buf.sample(16);
    expect(input.upPressed).toBe(true);
    expect(input.up).toBe(true);
  });

  it("does not lose a short Arrow Down grab tap between ticks", () => {
    const buf = new InputBuffer();
    buf.sample(0);
    buf.push("grab", true, 3);
    buf.push("grab", false, 7);
    const input = buf.sample(16);
    expect(input.grab).toBe(true);
  });

  it("pops when Arrow Down release and Space are within 50 ms", () => {
    const buf = new InputBuffer();
    buf.sample(0);
    buf.push("grab", true, 10);
    buf.push("grab", false, 40);
    buf.push("jump", true, 70);
    const input = buf.sample(80);
    expect(input.pop).toBe(true);
    expect(input.jumpPressed).toBe(true);
  });

  it("pops when Space comes first and Arrow Down is released within 50 ms", () => {
    const buf = new InputBuffer();
    buf.sample(0);
    buf.push("jump", true, 20);
    buf.push("grab", true, 5);
    buf.push("grab", false, 55);
    const input = buf.sample(80);
    expect(input.pop).toBe(true);
  });

  it("does not pop when the gap is longer than 50 ms", () => {
    const buf = new InputBuffer();
    buf.sample(0);
    buf.push("grab", true, 10);
    buf.push("grab", false, 20);
    buf.push("jump", true, 90);
    const input = buf.sample(100);
    expect(input.pop).toBe(false);
    expect(input.jumpPressed).toBe(true);
  });

  it("Arrow Right is both a push and a shove-it press", () => {
    const buf = new InputBuffer();
    buf.push("accel", true, 2);
    const input = buf.sample(16);
    expect(input.accel).toBe(true);
    expect(input.right).toBe(true);
    expect(input.rightPressed).toBe(true);
    expect(input.keyAccel).toBe(false);
  });

  it("D pushes without counting as an arrow trick", () => {
    const buf = new InputBuffer();
    buf.push("keyAccel", true, 2);
    const input = buf.sample(16);
    expect(input.accel).toBe(true);
    expect(input.keyAccel).toBe(true);
    expect(input.right).toBe(false);
  });

  it("holds the rope until its key is released", () => {
    const buf = new InputBuffer();
    buf.push("rope", true, 2);
    expect(buf.sample(16).rope).toBe(true);
    expect(buf.sample(32).rope).toBe(true);
    buf.push("rope", false, 40);
    expect(buf.sample(48).rope).toBe(false);
  });

  it("restart is a one-tick press", () => {
    const buf = new InputBuffer();
    buf.push("restart", true, 1);
    buf.push("restart", false, 2);
    buf.sample(16);
    expect(buf.restartPressed).toBe(true);
    buf.sample(32);
    expect(buf.restartPressed).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { GREY_BOX_LEVEL, sampleGround } from "@skate2die/sim";
import { BoardLean, groundAngle, screenLean } from "./board-lean.ts";
import type { ViewState } from "./view-state.ts";

function view(partial: Partial<ViewState>): ViewState {
  return {
    x: 8,
    y: 4.5,
    vx: 6,
    vy: 0,
    facing: 1,
    boardSpin: 0,
    boardShove: 0,
    grabPose: 0,
    crouch: 0,
    popAnim: 0,
    squash: 0,
    grounded: true,
    bail: 0,
    rope: { anchor: null, slack: 0, target: null },
    ...partial,
  };
}

/** Pixi: x' = localX * cos(rotation) * scaleX, y' = localX * sin(rotation) * scaleX. Positive y is down. */
function wheelOnScreen(localX: number, rotation: number, facing: number): { x: number; y: number } {
  const scaleX = facing >= 0 ? 1 : -1;
  return {
    x: localX * Math.cos(rotation) * scaleX,
    y: localX * Math.sin(rotation) * scaleX,
  };
}

describe("board lean", () => {
  it("reads the ground angle on a downhill and an uphill", () => {
    const downhill = sampleGround(GREY_BOX_LEVEL, 24)!;
    const uphill = sampleGround(GREY_BOX_LEVEL, 35)!;
    expect(groundAngle(GREY_BOX_LEVEL, 24)).toBeCloseTo(Math.atan2(downhill.ty, downhill.tx), 5);
    expect(groundAngle(GREY_BOX_LEVEL, 24)).toBeLessThan(-0.05);
    expect(groundAngle(GREY_BOX_LEVEL, 35)).toBeGreaterThan(0.05);
    expect(Math.atan2(uphill.ty, uphill.tx)).toBeGreaterThan(0.05);
  });

  it("puts both wheels on the slope, whichever way the rider faces", () => {
    for (const x of [24, 35]) {
      const angle = groundAngle(GREY_BOX_LEVEL, x);
      const rotation = screenLean(angle);
      for (const facing of [1, -1]) {
        const a = wheelOnScreen(10, rotation, facing);
        const b = wheelOnScreen(-10, rotation, facing);
        const screenRight = a.x >= b.x ? a : b;
        const screenLeft = a.x >= b.x ? b : a;
        if (angle < 0) expect(screenRight.y).toBeGreaterThan(screenLeft.y);
        else expect(screenRight.y).toBeLessThan(screenLeft.y);
      }
    }
  });

  it("follows the slope on the ground", () => {
    const lean = new BoardLean();
    for (let i = 0; i < 24; i++) lean.update(GREY_BOX_LEVEL, view({ x: 24, grounded: true }), 1 / 60);
    expect(lean.angle).toBeCloseTo(groundAngle(GREY_BOX_LEVEL, 24), 2);
    for (let i = 0; i < 24; i++) lean.update(GREY_BOX_LEVEL, view({ x: 35, grounded: true }), 1 / 60);
    expect(lean.angle).toBeCloseTo(groundAngle(GREY_BOX_LEVEL, 35), 2);
  });

  it("hangs from the rope, and goes over the top without spinning back", () => {
    const lean = new BoardLean();
    const swingTo = (x: number, y: number) => {
      const rope = { anchor: { x: 50, y: 10 }, slack: 0, target: null };
      for (let i = 0; i < 60; i++) lean.update(GREY_BOX_LEVEL, view({ x, y, grounded: false, rope }), 1 / 60);
      return lean.angle;
    };
    expect(swingTo(50, 5)).toBeCloseTo(0, 2);
    expect(swingTo(55, 5)).toBeCloseTo(Math.PI / 4, 2);
    expect(swingTo(51, 15)).toBeGreaterThan(2.5);
    expect(swingTo(49, 15)).toBeLessThan(-2.5);
  });

  it("keeps the take-off angle in the air, then turns toward the landing", () => {
    const lean = new BoardLean();
    for (let i = 0; i < 24; i++) lean.update(GREY_BOX_LEVEL, view({ x: 24, grounded: true }), 1 / 60);
    const takeoff = lean.angle;
    expect(takeoff).toBeLessThan(-0.05);
    lean.update(
      GREY_BOX_LEVEL,
      view({ x: 28, y: 4.4, vx: 10, vy: 6, grounded: false }),
      1 / 60,
    );
    expect(lean.angle).toBeCloseTo(takeoff, 2);
    for (let i = 0; i < 40; i++) {
      lean.update(
        GREY_BOX_LEVEL,
        view({ x: 34, y: 3.3, vx: 10, vy: -4, grounded: false }),
        1 / 60,
      );
    }
    expect(lean.angle).toBeGreaterThan(takeoff + 0.05);
    expect(lean.angle).toBeCloseTo(groundAngle(GREY_BOX_LEVEL, 35), 1);
  });
});

import { lerp, type PlayerState } from "@skate2die/sim";

export type ViewState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  boardSpin: number;
  boardShove: number;
  grabPose: number;
  crouch: number;
  popAnim: number;
  squash: number;
  grounded: boolean;
  bail: number;
};

export function snapshotView(p: PlayerState, boardShove = 0): ViewState {
  return {
    x: p.x,
    y: p.y,
    vx: p.vx,
    vy: p.vy,
    facing: p.facing,
    boardSpin: p.boardSpin,
    boardShove,
    grabPose: p.grabPose,
    crouch: p.crouch,
    popAnim: p.popAnim,
    squash: p.squash,
    grounded: p.grounded,
    bail: p.bail,
  };
}

export function interpolateView(a: ViewState, b: ViewState, t: number): ViewState {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    vx: lerp(a.vx, b.vx, t),
    vy: lerp(a.vy, b.vy, t),
    facing: b.facing,
    boardSpin: lerp(a.boardSpin, b.boardSpin, t),
    boardShove: lerp(a.boardShove, b.boardShove, t),
    grabPose: lerp(a.grabPose, b.grabPose, t),
    crouch: lerp(a.crouch, b.crouch, t),
    popAnim: lerp(a.popAnim, b.popAnim, t),
    squash: lerp(a.squash, b.squash, t),
    grounded: b.grounded,
    bail: b.bail,
  };
}

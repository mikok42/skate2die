import { type Point, TICK_DT } from "@skate2die/content";
import { lerp, type Level, Rope, trickText, type World } from "@skate2die/sim";
import type { ByteReader, ByteWriter } from "./wire/bytes.ts";

/** What others need to know about a rider to draw them. */
export type RiderPose = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  grounded: boolean;
  crashed: boolean;
  bail: number;
  /** In radians. */
  boardSpin: number;
  /** In turns. */
  boardShove: number;
  grabPose: number;
  crouch: number;
  popAnim: number;
  squash: number;
  rope: { anchor: Point | null; slack: number };
  trick: { text: string; bail: boolean };
};

const FULL_TURN = 2 * Math.PI;
const BLENDED = ["x", "y", "vx", "vy", "grabPose", "crouch", "popAnim", "squash"] as const;

/** Nobody rides or flies faster than this, so a longer way means a respawn or a restart. In m/s. */
const TELEPORT_SPEED = 45;

const FLAG = { facesLeft: 1, grounded: 2, crashed: 4, roped: 8, trickBail: 16 } as const;
const SPEED_SCALE = 256;
const ANGLE_SCALE = 4096;
const SHOVE_SCALE = 100;
const SHARE_SCALE = 255;
const CENTIMETRES = 100;

export function poseOf(world: World, level: Level): RiderPose {
  const p = world.player;
  const rope = new Rope(world, level);
  return {
    x: p.x,
    y: p.y,
    vx: p.vx,
    vy: p.vy,
    facing: p.facing,
    grounded: p.grounded,
    crashed: world.crashTicks > 0,
    bail: p.bail,
    boardSpin: p.boardSpin,
    boardShove: world.score.poseShove,
    grabPose: p.grabPose,
    crouch: p.crouch,
    popAnim: p.popAnim,
    squash: p.squash,
    rope: { anchor: rope.anchor, slack: rope.slack },
    trick: trickText(world),
  };
}

export function writePose(out: ByteWriter, pose: RiderPose): void {
  const { anchor, slack } = pose.rope;
  out.u8(
    (pose.facing < 0 ? FLAG.facesLeft : 0) |
      (pose.grounded ? FLAG.grounded : 0) |
      (pose.crashed ? FLAG.crashed : 0) |
      (anchor ? FLAG.roped : 0) |
      (pose.trick.bail ? FLAG.trickBail : 0),
  );
  out.f32(pose.x);
  out.f32(pose.y);
  out.i16(Math.round(pose.vx * SPEED_SCALE));
  out.i16(Math.round(pose.vy * SPEED_SCALE));
  out.u8(pose.bail);
  out.i16(Math.round(pose.boardSpin * ANGLE_SCALE));
  out.i8(Math.round(pose.boardShove * SHOVE_SCALE));
  out.u8(Math.round(pose.grabPose * SHARE_SCALE));
  out.u8(Math.round(pose.crouch * SHARE_SCALE));
  out.u8(pose.popAnim);
  out.u8(pose.squash);
  if (anchor) {
    out.f32(anchor.x);
    out.f32(anchor.y);
    out.varint(Math.round(slack * CENTIMETRES));
  }
  out.text(pose.trick.text);
}

export function readPose(input: ByteReader): RiderPose {
  const flags = input.u8();
  return {
    facing: flags & FLAG.facesLeft ? -1 : 1,
    grounded: (flags & FLAG.grounded) !== 0,
    crashed: (flags & FLAG.crashed) !== 0,
    x: input.f32(),
    y: input.f32(),
    vx: input.i16() / SPEED_SCALE,
    vy: input.i16() / SPEED_SCALE,
    bail: input.u8(),
    boardSpin: input.i16() / ANGLE_SCALE,
    boardShove: input.i8() / SHOVE_SCALE,
    grabPose: input.u8() / SHARE_SCALE,
    crouch: input.u8() / SHARE_SCALE,
    popAnim: input.u8(),
    squash: input.u8(),
    rope:
      flags & FLAG.roped
        ? { anchor: { x: input.f32(), y: input.f32() }, slack: input.varint() / CENTIMETRES }
        : { anchor: null, slack: 0 },
    trick: { text: input.text(), bail: (flags & FLAG.trickBail) !== 0 },
  };
}

/** The pose `t` of the way from `a` to `b`, which lie `ticks` apart. A rider who respawned jumps instead of gliding. */
export function blendPoses(a: RiderPose, b: RiderPose, t: number, ticks: number): RiderPose {
  const reach = TELEPORT_SPEED * TICK_DT * ticks;
  if ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 > reach * reach) return a;
  const pose: RiderPose = {
    ...b,
    boardSpin: blendTurn(a.boardSpin, b.boardSpin, t, FULL_TURN),
    boardShove: blendTurn(a.boardShove, b.boardShove, t, 1),
    rope: { ...b.rope, slack: lerp(a.rope.slack, b.rope.slack, t) },
  };
  for (const key of BLENDED) pose[key] = lerp(a[key], b[key], t);
  return pose;
}

/** The pose a moment later, for when the next snapshot is late. */
export function coast(pose: RiderPose, ticks: number): RiderPose {
  if (pose.crashed) return pose;
  return { ...pose, x: pose.x + pose.vx * TICK_DT * ticks, y: pose.y + pose.vy * TICK_DT * ticks };
}

/** The shorter way round, so that a finished flip does not spin back. */
function blendTurn(a: number, b: number, t: number, fullTurn: number): number {
  const way = b - a;
  return a + (way - Math.round(way / fullTurn) * fullTurn) * t;
}

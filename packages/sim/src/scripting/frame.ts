import type { Point, Track } from "@skate2die/content";
import { sampleGround } from "../terrain.ts";

const GROUND_REACH = 0.5;

/** Where an element stands and which way it leans: its origin and the unit vector along its base. */
export class Frame {
  readonly x: number;
  readonly y: number;
  readonly tx: number;
  readonly ty: number;

  constructor({ x, y }: Point, tx = 1, ty = 0) {
    this.x = x;
    this.y = y;
    this.tx = tx;
    this.ty = ty;
  }

  /** Leans with the ground, unless the origin hangs well above or below it. */
  static onGround(origin: Point, track: Track): Frame {
    const ground = sampleGround(track, origin.x);
    if (!ground || Math.abs(ground.y - origin.y) > GROUND_REACH) return new Frame(origin);
    return new Frame(origin, ground.tx, ground.ty);
  }

  toLocal(point: Point): Point {
    const dx = point.x - this.x;
    const dy = point.y - this.y;
    return { x: dx * this.tx + dy * this.ty, y: dy * this.tx - dx * this.ty };
  }

  toWorld({ x, y }: Point): Point {
    return { x: this.x + x * this.tx - y * this.ty, y: this.y + x * this.ty + y * this.tx };
  }
}

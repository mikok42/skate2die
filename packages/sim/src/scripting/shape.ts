import { type Point, RIDE_HEIGHT, RIDER_CLEARANCE, RIDER_HALF_WIDTH, RIDER_HEADROOM } from "@skate2die/content";
import { clamp } from "../math.ts";

export type Bounds = { left: number; right: number; bottom: number; top: number };

/** The part of an element the rider can touch, relative to the element's origin. */
export interface Shape {
  /** Area that stands for the shape in the editor. */
  readonly bounds: Bounds;
  /** How far below the origin the shape reaches, when that is more than `bounds` shows. */
  readonly radius?: number;
  /** `rider` is the rider's position in the element's frame. */
  touches(rider: Point): boolean;
}

/** A box standing on the element's origin. */
export class Box implements Shape {
  readonly bounds: Bounds;

  constructor(width: number, height: number) {
    this.bounds = { left: -width / 2, right: width / 2, bottom: 0, top: height };
  }

  touches({ x, y }: Point): boolean {
    const { left, right, bottom, top } = this.bounds;
    return (
      x + RIDER_HALF_WIDTH >= left &&
      x - RIDER_HALF_WIDTH <= right &&
      y - RIDE_HEIGHT < top - RIDER_CLEARANCE &&
      y > bottom - RIDER_HEADROOM
    );
  }
}

/** A ball resting on the element's origin. */
export class Ball implements Shape {
  readonly bounds: Bounds;
  readonly #radius: number;

  constructor(radius: number) {
    this.#radius = radius;
    this.bounds = { left: -radius, right: radius, bottom: 0, top: radius * 2 };
  }

  touches({ x, y }: Point): boolean {
    const dx = Math.max(0, Math.abs(x) - RIDER_HALF_WIDTH);
    const nearest = clamp(this.#radius, y - RIDE_HEIGHT + RIDER_CLEARANCE, y + RIDER_HEADROOM);
    const dy = nearest - this.#radius;
    return dx * dx + dy * dy < this.#radius * this.#radius;
  }
}

/** A vertical band that starts at the origin and catches the rider's centre at any height. */
export class Gate implements Shape {
  readonly bounds: Bounds;

  constructor(width = 1, visibleHeight = 2) {
    this.bounds = { left: 0, right: width, bottom: 0, top: visibleHeight };
  }

  touches({ x }: Point): boolean {
    return x >= this.bounds.left && x <= this.bounds.right;
  }
}

/** Everything within a radius below the origin. */
export class Reach implements Shape {
  readonly bounds: Bounds;
  readonly radius: number;

  /** `bounds` is the area of the picture. */
  constructor(radius: number, bounds: Bounds) {
    this.radius = radius;
    this.bounds = bounds;
  }

  touches({ x, y }: Point): boolean {
    return y < 0 && x * x + y * y <= this.radius * this.radius;
  }
}

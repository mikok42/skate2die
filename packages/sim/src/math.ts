import type { Point } from "@skate2die/content";

export function f(n: number): number {
  return Math.fround(n);
}

export function clamp(n: number, lo: number, hi: number): number {
  return n < lo ? lo : n > hi ? hi : n;
}

export function length(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

/** Sine of an angle in turns. Plain arithmetic, so that every machine gets the same bits. */
export function sine(turns: number): number {
  const t = turns - Math.floor(turns + 0.5);
  const folded = t > 0.25 ? 0.5 - t : t < -0.25 ? -0.5 - t : t;
  const a = folded * 6.283185307179586;
  const s = a * a;
  return a * (1 - (s / 6) * (1 - (s / 20) * (1 - (s / 42) * (1 - s / 72))));
}

export function cosine(turns: number): number {
  return sine(turns + 0.25);
}

/** `point` rotated around the origin. Positive turns are counter-clockwise. */
export function rotate({ x, y }: Point, turns: number): Point {
  const cos = cosine(turns);
  const sin = sine(turns);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function f(n: number): number {
  return Math.fround(n);
}

export function clamp(n: number, lo: number, hi: number): number {
  return n < lo ? lo : n > hi ? hi : n;
}

export function length(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

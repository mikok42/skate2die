import type { Track } from "@skate2die/content";
import { length } from "./math.ts";

export type GroundHit = {
  y: number;
  tx: number;
  ty: number;
};

export function sampleGround(track: Track, x: number): GroundHit | null {
  const firstLine = track.polylines[0];
  const lastLine = track.polylines[track.polylines.length - 1];
  const first = firstLine?.[0];
  const last = lastLine?.[lastLine.length - 1];
  if (first && x < first.x) return { y: first.y, tx: 1, ty: 0 };
  if (last && x > last.x) return { y: last.y, tx: 1, ty: 0 };

  for (const line of track.polylines) {
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i]!;
      const b = line[i + 1]!;
      const minX = a.x < b.x ? a.x : b.x;
      const maxX = a.x > b.x ? a.x : b.x;
      if (x < minX || x > maxX) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const span = dx === 0 ? 1 : dx;
      const t = (x - a.x) / span;
      const y = a.y + dy * t;
      const len = length(dx, dy);
      const tx = dx / len;
      const ty = dy / len;
      return { y, tx, ty };
    }
  }
  return null;
}

export function trackBounds(track: Track): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const line of track.polylines) {
    for (const p of line) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  return { minX, maxX, minY, maxY };
}

import type { LevelTheme } from "./format.ts";

/** Ground colours used when a format 1 park level has none of its own. Index order is the old drawing order. */
export const TERRAIN_COLOURS = [0x5f8f6a, 0x6d7380, 0xc9844a, 0x4f7f9a, 0xd06a4f, 0x3f8f86, 0xc9a227, 0x7a6bb5, 0x4f6f9a] as const;

/** Ground colours used when a format 1 rooftop level has none of its own. */
export const ROOF_COLOURS = [0x6d5a78, 0x8a5a4a, 0x4f5d78, 0x7a4e62, 0x5c6b58, 0x8a7048, 0x4a5568, 0x6a4f6e] as const;

export const DEFAULT_TERRAIN_COLOUR = TERRAIN_COLOURS[0];

export function paletteFor(theme: LevelTheme | undefined): readonly number[] {
  return theme === "rooftops" ? ROOF_COLOURS : TERRAIN_COLOURS;
}

/** Colour a format 1 section had, from its place in the list and the level theme. */
export function colourForIndex(index: number, theme?: LevelTheme): number {
  const palette = paletteFor(theme);
  return palette[index % palette.length]!;
}

export function isTerrainColour(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffff;
}

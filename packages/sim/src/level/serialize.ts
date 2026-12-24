import type { LevelData } from "./format.ts";

/** Level file text with one ground section or element per line, so that git diffs stay readable. */
export function serializeLevel(level: LevelData): string {
  const { terrain, elements, ...header } = level;
  const lines = [
    ...Object.entries(header).map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`),
    `"terrain": ${list(terrain)}`,
    `"elements": ${list(elements)}`,
  ];
  return `{\n  ${lines.join(",\n  ")}\n}\n`;
}

function list(items: readonly unknown[]): string {
  if (items.length === 0) return "[]";
  return `[\n    ${items.map((item) => JSON.stringify(item)).join(",\n    ")}\n  ]`;
}

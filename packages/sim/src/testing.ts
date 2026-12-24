import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import type { ElementData } from "./level/format.ts";
import { Level } from "./level/level.ts";

export function hold(partial: Partial<Input>): Input {
  return { ...EMPTY_INPUT, ...partial };
}

/** 200 m of flat ground at height 1 with the given elements on it. */
export function flatLevel(...elements: (Pick<ElementData, "type" | "x"> & Partial<ElementData>)[]): Level {
  return Level.parse({
    format: 1,
    id: "test",
    name: "Test",
    spawnX: 2,
    terrain: [[{ x: 0, y: 1 }, { x: 200, y: 1 }]],
    elements: elements.map((element, i) => ({ id: `element-${i}`, y: 1, ...element })),
  });
}

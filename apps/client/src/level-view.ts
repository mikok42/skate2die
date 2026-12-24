import type { Point } from "@skate2die/content";
import { type ElementState, type Level, sampleGround, trackBounds } from "@skate2die/sim";
import { Container, Graphics } from "pixi.js";
import { ElementSprite } from "./element-sprite.ts";
import { PIXELS_PER_METRE as SCALE } from "./pixi-brush.ts";

const SECTION_FILL = [0x5f8f6a, 0x6d7380, 0xc9844a, 0x4f7f9a, 0xd06a4f, 0x3f8f86, 0xc9a227, 0x7a6bb5, 0x4f6f9a];
const GROUND_DEPTH = 2.75;

/** Draws a level: scenery, ground and elements. */
export class LevelView {
  readonly container = new Container();
  readonly #level: Level;
  readonly #bounds: ReturnType<typeof trackBounds>;
  readonly #elements: ElementSprite[];

  constructor(level: Level) {
    this.#level = level;
    this.#bounds = trackBounds(level);
    this.#elements = level.elements.map((element) => new ElementSprite(element));
    this.container.addChild(this.#scenery(), this.#ground(), ...this.#elements.map(({ container }) => container));
  }

  update(states: readonly ElementState[]): void {
    this.#elements.forEach((element, i) => element.update(states[i]!));
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }

  /** Screen height of the bottom edge of the ground. */
  get #floor(): number {
    return (GROUND_DEPTH - this.#bounds.minY) * SCALE;
  }

  #scenery(): Graphics {
    const g = new Graphics();
    const { minX, maxX } = this.#bounds;
    for (let i = 0, x = minX - 20; x < maxX + 4; i++, x += 28) {
      g.ellipse(x * SCALE, this.#floor - 50, 90, 70 + ((i * 11) % 36));
      g.fill({ color: i % 2 === 0 ? 0x6aa86a : 0x4f8f62 });
    }
    for (let i = 0, x = minX + 8; x < maxX - 16; i++, x += 16) {
      const ground = sampleGround(this.#level, x);
      if (!ground) continue;
      const base = -ground.y * SCALE;
      g.rect(x * SCALE, base - 34, 5, 34);
      g.fill({ color: 0x6b4226 });
      g.circle(x * SCALE + 2, base - 46, 16);
      g.fill({ color: i % 2 === 0 ? 0x2f9e57 : 0x248a48 });
    }
    return g;
  }

  #ground(): Graphics {
    const g = new Graphics();
    this.#level.polylines.forEach((section, i) => {
      const first = section[0]!;
      const last = section.at(-1)!;
      tracePath(g, section);
      g.lineTo(last.x * SCALE, this.#floor);
      g.lineTo(first.x * SCALE, this.#floor);
      g.closePath();
      g.fill({ color: SECTION_FILL[i % SECTION_FILL.length]! });
      tracePath(g, section);
      g.stroke({ width: 4, color: 0xf4efe4 });
    });
    return g;
  }
}

function tracePath(g: Graphics, points: readonly Point[]): void {
  points.forEach(({ x, y }, i) => {
    if (i === 0) g.moveTo(x * SCALE, -y * SCALE);
    else g.lineTo(x * SCALE, -y * SCALE);
  });
}

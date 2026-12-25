import type { Point } from "@skate2die/content";
import { type ElementState, type Level, sampleGround, trackBounds } from "@skate2die/sim";
import { Container, Graphics } from "pixi.js";
import { ElementSprite } from "./element-sprite.ts";
import { PIXELS_PER_METRE as SCALE } from "./pixi-brush.ts";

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
    return this.#level.theme === "rooftops" ? this.#rooftops() : this.#park();
  }

  #park(): Graphics {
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

  #rooftops(): Graphics {
    const g = new Graphics();
    const { minX, maxX } = this.#bounds;
    for (let i = 0, x = minX - 16; x < maxX + 8; i++, x += 11) {
      const height = 70 + ((i * 17) % 90);
      const width = 28 + ((i * 5) % 18);
      g.rect(x * SCALE, this.#floor - height, width, height + 8);
      g.fill({ color: i % 2 === 0 ? 0x2c2438 : 0x3a2c40 });
      for (let row = 0; row < 3; row++) {
        g.rect(x * SCALE + 6, this.#floor - height + 10 + row * 16, 6, 8);
        g.fill({ color: (i + row) % 3 === 0 ? 0xffc978 : 0x6a5870 });
      }
    }
    for (let i = 0, x = minX + 6; x < maxX - 10; i++, x += 18) {
      const ground = sampleGround(this.#level, x);
      if (!ground) continue;
      const base = -ground.y * SCALE;
      g.rect(x * SCALE, base - 22, 10, 8);
      g.fill({ color: 0x8d93a6 });
      g.rect(x * SCALE + 2, base - 28, 6, 6);
      g.fill({ color: 0xb7bdd0 });
    }
    return g;
  }

  #ground(): Graphics {
    const g = new Graphics();
    const edge = this.#level.theme === "rooftops" ? 0xf0d2b0 : 0xf4efe4;
    this.#level.data.terrain.forEach((section) => {
      const first = section.points[0]!;
      const last = section.points.at(-1)!;
      tracePath(g, section.points);
      g.lineTo(last.x * SCALE, this.#floor);
      g.lineTo(first.x * SCALE, this.#floor);
      g.closePath();
      g.fill({ color: section.colour });
      tracePath(g, section.points);
      g.stroke({ width: 4, color: edge });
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

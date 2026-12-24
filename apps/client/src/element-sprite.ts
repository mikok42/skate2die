import type { ElementState, PlacedElement } from "@skate2die/sim";
import { Container, Graphics } from "pixi.js";
import { PIXELS_PER_METRE, PixiBrush } from "./pixi-brush.ts";

/** One element on screen. Repaints only when the element's own state changes. */
export class ElementSprite {
  readonly container = new Container();
  readonly #placed: PlacedElement;
  readonly #graphics = new Graphics();
  #painted = "";

  constructor(placed: PlacedElement) {
    this.#placed = placed;
    this.container.addChild(this.#graphics);
    this.container.rotation = -Math.atan2(placed.frame.ty, placed.frame.tx);
    this.update(placed.initialState());
  }

  update(state: ElementState): void {
    const { element, frame } = this.#placed;
    this.container.visible = state.asleep === 0;
    this.container.position.set((frame.x + state.dx) * PIXELS_PER_METRE, -(frame.y + state.dy) * PIXELS_PER_METRE);

    const look = JSON.stringify(state.own);
    if (look === this.#painted) return;
    this.#painted = look;
    this.#graphics.clear();
    element.paint(new PixiBrush(this.#graphics), state.own);
  }
}

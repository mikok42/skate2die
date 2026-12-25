import type { ElementState, PlacedElement } from "@skate2die/sim";
import { Container, Graphics } from "pixi.js";
import { PIXELS_PER_METRE, PixiBrush } from "./pixi-brush.ts";

const TURN = Math.PI * 2;

/** One element on screen. Repaints only when the element's own state changes. */
export class ElementSprite {
  readonly container = new Container();
  readonly #placed: PlacedElement;
  readonly #base = new Graphics();
  readonly #body = new Container();
  readonly #graphics = new Graphics();
  #painted = "";

  constructor(placed: PlacedElement) {
    this.#placed = placed;
    this.#body.addChild(this.#graphics);
    this.container.addChild(this.#base, this.#body);
    this.container.rotation = -Math.atan2(placed.frame.ty, placed.frame.tx);
    this.container.position.set(placed.frame.x * PIXELS_PER_METRE, -placed.frame.y * PIXELS_PER_METRE);
    placed.element.paintBase(new PixiBrush(this.#base));
    this.update(placed.initialState());
  }

  update(state: ElementState): void {
    const { element } = this.#placed;
    this.container.visible = state.asleep === 0;
    this.#body.position.set(state.dx * PIXELS_PER_METRE, -state.dy * PIXELS_PER_METRE);
    this.#body.rotation = -state.turn * TURN;

    const look = JSON.stringify(state.own);
    if (look === this.#painted) return;
    this.#painted = look;
    this.#graphics.clear();
    element.paint(new PixiBrush(this.#graphics), state.own);
  }
}

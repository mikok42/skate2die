import { LAND_SQUASH_TICKS, OLLIE_POP_TICKS, RIDE_HEIGHT } from "@skate2die/content";
import { type Level, sampleGround } from "@skate2die/sim";
import { Container, Graphics, Text } from "pixi.js";
import { BoardLean, screenLean } from "./board-lean.ts";
import { PIXELS_PER_METRE as SCALE } from "./pixi-brush.ts";
import { RopeView } from "./rope-view.ts";
import type { ViewState } from "./view-state.ts";

/** The raised hand on the rope, in the rider's own pixels. */
const HAND = { x: 5, y: -34 };
const SKIN = 0xf0c9a0;

/** One colour per seat, up to eight riders. */
export const RIDER_COLOURS = [0x8ecae6, 0xf4a261, 0x90be6d, 0xf28482, 0xc77dff, 0xffe066, 0x4cc9f0, 0xf7b2d9] as const;

export function riderColour(seat: number): number {
  return RIDER_COLOURS[seat % RIDER_COLOURS.length]!;
}

/** A rider on screen: board, body, rope, and the name and trick over their head. */
export class RiderSprite {
  readonly container = new Container();
  readonly #rider = new Container();
  readonly #board = new Graphics();
  readonly #body = new Graphics();
  readonly #rope = new RopeView();
  readonly #tag = new Text({ text: "", style: { fontFamily: "ui-monospace, Menlo, monospace", fontSize: 13, fontWeight: "700", fill: 0xffffff, stroke: { color: 0x1b1d22, width: 4 } } });
  readonly #trick = new Text({ text: "", style: { fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12, fontWeight: "700", fill: 0xffffff, stroke: { color: 0x1b1d22, width: 4 } } });
  readonly #colour: number;
  readonly #lean = new BoardLean();
  /** Another rider's name sits higher, so that two riders at the start do not write over each other. */
  readonly #tagHeight: number;

  constructor(seat: number, isOwn: boolean) {
    this.#colour = riderColour(seat);
    this.#tagHeight = isOwn ? 58 : 80;
    this.#tag.anchor.set(0.5, 1);
    this.#trick.anchor.set(0.5, 1);
    this.#rider.addChild(this.#board, this.#body);
    this.container.addChild(this.#rope.graphics, this.#rider, this.#tag, this.#trick);
  }

  reset(): void {
    this.#lean.reset();
    this.#rope.reset();
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }

  draw(
    view: ViewState,
    crashed: boolean,
    level: Level | null,
    dt: number,
    tag: string | null,
    trick: { text: string; bail: boolean } | null,
    ropeHeld = false,
  ): void {
    const slope = level ? this.#lean.update(level, view, dt) : 0;
    const face = view.facing >= 0 ? 1 : -1;
    const popT = view.popAnim / OLLIE_POP_TICKS;
    const squashT = view.squash / LAND_SQUASH_TICKS;
    const { crouch, grabPose: grab } = view;

    const board = this.#board;
    board.clear();
    board.roundRect(-16, 6, 32, 6, 2);
    board.fill({ color: view.bail > 0 || crashed ? 0xaa4444 : 0xd8dde6 });
    board.circle(-10, 14, 3.2);
    board.circle(10, 14, 3.2);
    board.fill({ color: 0x22262e });
    board.rotation = (view.boardSpin + view.boardShove * 0.9) * face;
    board.scale.x = 1 - Math.abs(view.boardShove) * 0.35;
    board.y = view.grounded ? 0 : -popT * 6;
    board.pivot.set(0, 9);

    const body = this.#body;
    body.clear();
    const lower = crouch * 16 + grab * 8 + squashT * 8;
    const stretch = popT * 6;
    body.circle(0, -18 + lower - stretch, 7);
    body.fill({ color: SKIN });
    body.rect(-5, -12 + lower - stretch, 10, 16 - crouch * 4);
    body.fill({ color: crashed ? 0xff6b6b : this.#colour });

    if (grab > 0.05) {
      body.moveTo(-4, -2 + lower);
      body.lineTo(-10, 8);
      body.moveTo(4, -2 + lower);
      body.lineTo(10, 8);
      body.stroke({ width: 3, color: SKIN });
    }

    if (view.rope.anchor) {
      body.moveTo(4, -8 + lower).lineTo(HAND.x, HAND.y);
      body.stroke({ width: 3, color: SKIN, cap: "round" });
    }

    if (popT > 0.05 && !view.grounded) {
      body.rect(-3, 2, 6, 8);
      body.fill({ color: this.#colour });
    }

    const ground = level ? sampleGround(level, view.x) : null;
    const contactY = view.grounded && ground ? ground.y : view.y - RIDE_HEIGHT;
    const rider = this.#rider;
    rider.pivot.set(0, 14);
    rider.x = view.x * SCALE;
    rider.y = -contactY * SCALE + 2.24;
    rider.scale.x = face * (1 + squashT * 0.18);
    rider.scale.y = 1 - squashT * 0.28;
    const lean = screenLean(slope);
    rider.rotation = crashed ? 1.1 * face : lean + (view.grounded ? 0 : -view.boardSpin * 0.08 * face);
    rider.updateLocalTransform();
    this.#rope.draw(view, rider.localTransform.apply(HAND), dt, ropeHeld);

    this.#tag.text = tag ?? "";
    this.#tag.position.set(rider.x, rider.y - this.#tagHeight);
    this.#tag.style.fill = this.#colour;
    this.#trick.text = trick?.text ?? "";
    this.#trick.style.fill = trick?.bail ? 0xff6b6b : 0xffffff;
    this.#trick.position.set(rider.x, rider.y - this.#tagHeight - 16);
  }
}

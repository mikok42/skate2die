import { Box, type Brush, choice, Element, type HookContext, number } from "../scripting/index.ts";

const THICKNESS = 0.12;
const ARROW = 0.5;

/** Speeds the rider up along the track. */
export class BoostPad extends Element<typeof BoostPad.fields> {
  static readonly type = "boost-pad";
  static readonly label = "Boost pad";
  static readonly body = "surface";
  static readonly fields = {
    width: number(3, { min: 1, max: 20, unit: "m" }),
    power: number(6, { min: 1, max: 18, unit: "m/s" }),
    direction: choice("right", ["right", "left"]),
  };

  get shape(): Box {
    return new Box(this.props.width, 0.2);
  }

  get #sign(): number {
    return this.props.direction === "right" ? 1 : -1;
  }

  override onContactStart({ rider }: HookContext): void {
    rider.push(this.props.power * this.#sign);
  }

  paint(brush: Brush): void {
    const { width } = this.props;
    brush.rect(-width / 2, 0, width, THICKNESS, 0x1c7c8c, 0.05);
    const arrows = Math.floor(width / ARROW);
    for (let i = 0; i < arrows; i++) {
      const x = (i - (arrows - 1) / 2) * ARROW;
      const tip = x + 0.17 * this.#sign;
      const back = x - 0.17 * this.#sign;
      brush.polygon([{ x: back, y: 0.01 }, { x: tip, y: THICKNESS / 2 }, { x: back, y: THICKNESS - 0.01 }], 0x7df9ff);
    }
  }
}

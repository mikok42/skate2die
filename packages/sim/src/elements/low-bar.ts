import { Box, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

/** Room under the bar for a crouching rider. */
const CLEARANCE = 0.66;
const STRIPE = 0.6;

/** Passes over a crouching rider and crashes everyone else. High ollies clear it. */
export class LowBar extends Element<typeof LowBar.fields> {
  static readonly type = "low-bar";
  static readonly label = "Low bar";
  static readonly body = "obstacle";
  static readonly fields = {
    width: number(1.2, { min: 0.6, max: 40, unit: "m" }),
    height: number(1.8, { min: 1, max: 10, unit: "m" }),
  };

  /** Reaches the ground, because the room under the bar is only safe for a crouching rider. */
  get shape(): Box {
    return new Box(this.props.width, this.props.height);
  }

  override onContact({ rider }: HookContext): void {
    if (!rider.ducked) rider.crash();
  }

  override paintBase(brush: Brush): void {
    const { width, height } = this.props;
    for (const side of [-1, 1]) brush.rect(side * (width / 2 - 0.12) - 0.06, 0, 0.12, height, 0x4a5078);
  }

  paint(brush: Brush): void {
    const { width, height } = this.props;
    const depth = height - CLEARANCE;
    brush.rect(-width / 2, CLEARANCE, width, depth, 0xffc531, 0.08);
    const stripes = Math.max(1, Math.round(width / STRIPE));
    const step = width / stripes;
    for (let i = 0; i < stripes; i++) {
      const x = -width / 2 + i * step;
      brush.polygon([{ x, y: CLEARANCE }, { x: x + step / 2, y: CLEARANCE }, { x: x + step, y: CLEARANCE + 0.26 }, { x: x + step / 2, y: CLEARANCE + 0.26 }], 0x22262e);
    }
    const arrow = Math.min(0.32, depth * 0.3);
    const y = CLEARANCE + 0.26 + (depth - 0.26) / 2;
    brush.polygon([{ x: -arrow, y: y + arrow * 0.6 }, { x: arrow, y: y + arrow * 0.6 }, { x: 0, y: y - arrow * 0.8 }], 0x22262e);
  }
}

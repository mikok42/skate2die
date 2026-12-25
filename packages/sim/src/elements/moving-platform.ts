import { TICK_HZ } from "@skate2die/content";
import { cosine } from "../math.ts";
import { Box, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

const THICKNESS = 0.35;
const RAIL_STEP = 1;

/** A deck that glides between two places and slows down at both. Stands still when it has nowhere to go. */
export class MovingPlatform extends Element<typeof MovingPlatform.fields> {
  static readonly type = "moving-platform";
  static readonly label = "Moving platform";
  static readonly body = "platform";
  static readonly fields = {
    width: number(5, { min: 1, max: 40, unit: "m" }),
    right: number(8, { min: -40, max: 40, step: 0.5, unit: "m" }),
    up: number(0, { min: -20, max: 20, step: 0.5, unit: "m" }),
    seconds: number(5, { min: 1, max: 60, unit: "s" }),
    start: number(0, { min: 0, max: 1, step: 0.05 }),
  };

  get shape(): Box {
    return new Box(this.props.width, THICKNESS);
  }

  override onTick({ self, tick }: HookContext): void {
    const { right, up, seconds, start } = this.props;
    const progress = (1 - cosine(tick / (seconds * TICK_HZ) + start)) / 2;
    self.moveTo(right * progress, up * progress);
  }

  override paintBase(brush: Brush): void {
    const { right, up } = this.props;
    const dots = Math.ceil(Math.max(Math.abs(right), Math.abs(up)) / RAIL_STEP);
    for (let i = 0; i <= dots && dots > 0; i++) {
      const isEnd = i === 0 || i === dots;
      brush.circle((right * i) / dots, (up * i) / dots + THICKNESS / 2, isEnd ? 0.16 : 0.06, 0x8a93b8);
    }
  }

  paint(brush: Brush): void {
    const { width } = this.props;
    brush.rect(-width / 2, 0, width, THICKNESS, 0x2f6f8f, 0.1);
    brush.rect(-width / 2, THICKNESS - 0.12, width, 0.12, 0x5ee6ff, 0.05);
    for (const side of [-1, 1]) brush.circle(side * (width / 2 - 0.45), 0.1, 0.13, 0xf4f1ea);
  }
}

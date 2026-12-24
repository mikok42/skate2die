import { Box, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

export class Cone extends Element<typeof Cone.fields> {
  static readonly type = "cone";
  static readonly label = "Cone";
  static readonly body = "obstacle";
  static readonly fields = {
    width: number(1.1, { min: 0.3, max: 4, unit: "m" }),
    height: number(0.85, { min: 0.3, max: 4, unit: "m" }),
  };

  get shape(): Box {
    return new Box(this.props.width, this.props.height);
  }

  override onCollision({ rider }: HookContext): void {
    rider.crash();
  }

  paint(brush: Brush): void {
    const { width, height } = this.props;
    const tip = { x: 0, y: height };
    brush.polygon([tip, { x: width / 2, y: 0 }, { x: -width / 2, y: 0 }], 0xffb703);
  }
}

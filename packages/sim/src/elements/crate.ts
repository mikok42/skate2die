import { Box, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

export class Crate extends Element<typeof Crate.fields> {
  static readonly type = "crate";
  static readonly label = "Crate";
  static readonly body = "obstacle";
  static readonly fields = {
    width: number(1.3, { min: 0.3, max: 10, unit: "m" }),
    height: number(1.1, { min: 0.3, max: 10, unit: "m" }),
  };

  get shape(): Box {
    return new Box(this.props.width, this.props.height);
  }

  override onCollision({ rider }: HookContext): void {
    rider.crash();
  }

  paint(brush: Brush): void {
    const { width, height } = this.props;
    brush.rect(-width / 2, 0, width, height, 0xd9843b, 0.07);
    brush.rect(-width / 2 + 0.1, height - 0.2, width - 0.2, 0.1, 0xf0c27a);
  }
}

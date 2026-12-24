import { Box, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

export class Barrier extends Element<typeof Barrier.fields> {
  static readonly type = "barrier";
  static readonly label = "Barrier";
  static readonly body = "obstacle";
  static readonly fields = {
    width: number(1.5, { min: 0.3, max: 10, unit: "m" }),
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
    brush.rect(-width / 2, 0, width, height, 0xe24b4b);
    brush.rect(-width / 2, height * 0.52, width, height * 0.13, 0xf4f1ea);
  }
}

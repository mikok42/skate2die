import { type Brush, Element, Gate, type HookContext } from "../scripting/index.ts";

export class Checkpoint extends Element<typeof Checkpoint.fields> {
  static readonly type = "checkpoint";
  static readonly label = "Checkpoint";
  static readonly body = "trigger";
  static readonly fields = {};

  get shape(): Gate {
    return new Gate();
  }

  override get catchesRope(): boolean {
    return false;
  }

  override onTriggerEnter({ rider, self }: HookContext): void {
    rider.saveCheckpoint(self.x);
  }

  paint(brush: Brush): void {
    brush.rect(0, 0, 0.1, 1.29, 0xf4f1ea);
    brush.polygon([{ x: 0.1, y: 1.29 }, { x: 0.67, y: 1.05 }, { x: 0.1, y: 0.81 }], 0xff5d73);
  }
}

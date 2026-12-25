import { type Brush, Element, Gate, type HookContext } from "../scripting/index.ts";

const SQUARE = 0.24;
const SQUARES = 4;
const POLE_WIDTH = 0.14;
const POLE_HEIGHT = 1.86;

export class FinishLine extends Element<typeof FinishLine.fields> {
  static readonly type = "finish-line";
  static readonly label = "Finish line";
  static readonly body = "trigger";
  static readonly fields = {};

  get shape(): Gate {
    return new Gate();
  }

  override get catchesRope(): boolean {
    return false;
  }

  override onTriggerEnter({ rider }: HookContext): void {
    rider.finish();
  }

  paint(brush: Brush): void {
    brush.rect(0, 0, POLE_WIDTH, POLE_HEIGHT, 0x22262e);
    for (let row = 1; row <= SQUARES; row++) {
      for (let col = 0; col < SQUARES; col++) {
        const color = (row + col) % 2 === 0 ? 0x22262e : 0xf4f1ea;
        brush.rect(POLE_WIDTH + col * SQUARE, POLE_HEIGHT - row * SQUARE, SQUARE, SQUARE, color);
      }
    }
  }
}

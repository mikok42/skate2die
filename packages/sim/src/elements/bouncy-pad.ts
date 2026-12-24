import { Box, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

const WOBBLE_TICKS = 16;
const HEIGHT = 0.3;

type State = { wobble: number };

/** Throws the rider into the air. */
export class BouncyPad extends Element<typeof BouncyPad.fields, State> {
  static readonly type = "bouncy-pad";
  static readonly label = "Bouncy pad";
  static readonly body = "surface";
  static readonly fields = {
    width: number(2, { min: 1, max: 10, unit: "m" }),
    strength: number(13, { min: 4, max: 22, unit: "m/s" }),
  };

  get shape(): Box {
    return new Box(this.props.width, HEIGHT);
  }

  override initialState(): State {
    return { wobble: 0 };
  }

  override onContactStart({ rider, state }: HookContext<State>): void {
    rider.launch(this.props.strength);
    state.wobble = WOBBLE_TICKS;
  }

  override onTick({ state }: HookContext<State>): void {
    if (state.wobble > 0) state.wobble -= 1;
  }

  paint(brush: Brush, { wobble }: Readonly<State>): void {
    const { width } = this.props;
    const height = HEIGHT + (wobble / WOBBLE_TICKS) * 0.25;
    brush.rect(-width / 2 + 0.15, 0, 0.1, height, 0x3a3f4b);
    brush.rect(width / 2 - 0.25, 0, 0.1, height, 0x3a3f4b);
    brush.rect(-width / 2, height - 0.12, width, 0.12, 0xff4fa3, 0.06);
  }
}

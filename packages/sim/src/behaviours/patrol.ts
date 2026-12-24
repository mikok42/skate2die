import { TICK_HZ } from "@skate2die/content";
import { Behaviour, type HookContext, number } from "../scripting/index.ts";

type State = { age: number };

/** Moves the element to an offset and back, over and over. */
export class Patrol extends Behaviour<typeof Patrol.fields, State> {
  static readonly type = "patrol";
  static readonly label = "Patrol";
  static readonly fields = {
    right: number(4, { min: -30, max: 30, step: 0.5, unit: "m" }),
    up: number(0, { min: -30, max: 30, step: 0.5, unit: "m" }),
    seconds: number(3, { min: 0.5, max: 60, unit: "s" }),
  };

  override initialState(): State {
    return { age: 0 };
  }

  override onTick({ self, state }: HookContext<State>): void {
    const period = Math.round(this.props.seconds * TICK_HZ);
    state.age = (state.age + 1) % period;
    const phase = (state.age / period) * 2;
    const progress = phase < 1 ? phase : 2 - phase;
    self.moveTo(this.props.right * progress, this.props.up * progress);
  }
}

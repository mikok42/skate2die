import { GRAVITY, TICK_DT, TICK_HZ } from "@skate2die/content";
import { Box, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

const THICKNESS = 0.28;
const BOARD = 1;
const FALL_TICKS = 48;
/** How far it has tipped over at the end of the fall, in turns. */
const TIP = 0.06;

type State = {
  /** Ticks since the first touch. Zero on a whole plank. */
  strain: number;
};

/** Holds the rider for a moment, breaks off and grows back later. */
export class CrumblingPlank extends Element<typeof CrumblingPlank.fields, State> {
  static readonly type = "crumbling-plank";
  static readonly label = "Crumbling plank";
  static readonly body = "platform";
  static readonly fields = {
    width: number(4, { min: 1, max: 20, unit: "m" }),
    holds: number(0.6, { min: 0.1, max: 10, unit: "s" }),
    returns: number(2.5, { min: 0.5, max: 60, unit: "s" }),
  };

  get shape(): Box {
    return new Box(this.props.width, THICKNESS);
  }

  get #holdTicks(): number {
    return Math.round(this.props.holds * TICK_HZ);
  }

  override initialState(): State {
    return { strain: 0 };
  }

  override onContactStart({ state }: HookContext<State>): void {
    if (state.strain === 0) state.strain = 1;
  }

  /** Once started, it breaks even if the rider has already left. */
  override onTick({ self, state }: HookContext<State>): void {
    if (state.strain === 0) return;
    state.strain += 1;
    const fallen = state.strain - this.#holdTicks;
    if (fallen < 0) return;
    if (fallen < FALL_TICKS) {
      const seconds = fallen * TICK_DT;
      self.loosen();
      self.moveTo(0, (-GRAVITY * seconds * seconds) / 2);
      self.turnTo((TIP * fallen) / FALL_TICKS);
    } else {
      state.strain = 0;
      self.moveTo(0, 0);
      self.turnTo(0);
      self.sleep(this.props.returns * TICK_HZ);
    }
  }

  paint(brush: Brush, { strain }: Readonly<State>): void {
    const { width } = this.props;
    const boards = Math.max(1, Math.round(width / BOARD));
    const board = width / boards;
    const isCracked = strain > 0;
    for (let i = 0; i < boards; i++) {
      const shake = isCracked ? (((strain >> 1) + i) % 2) * 0.05 : 0;
      const x = -width / 2 + i * board;
      brush.rect(x + 0.03, -shake, board - 0.06, THICKNESS, isCracked ? 0xe0703a : 0xd9a05b, 0.05);
      if (isCracked) brush.polygon([{ x: x + board * 0.4, y: THICKNESS }, { x: x + board * 0.6, y: THICKNESS }, { x: x + board * 0.45, y: 0.04 }], 0x4a2418);
    }
    brush.rect(-width / 2, THICKNESS - 0.07, width, 0.07, isCracked ? 0xffb38a : 0xffd9a0);
  }
}

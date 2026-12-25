import { TICK_DT } from "@skate2die/content";
import { Box, type Brush, choice, Element, type HookContext, number } from "../scripting/index.ts";

/** How strongly the wind drags the rider along, per second. */
const LIFT_GRIP = 3;
const STANDING_GRIP = 0.5;
const DUCKED_GRIP = 0.12;

const FRAMES = 12;
const TICKS_PER_FRAME = 3;
const STREAK_GAP = 0.9;
const STREAK_LENGTH = 1.1;
const HOUSING = 0.35;

type State = { frame: number };

/** Blows through a zone. Up it carries riders who are in the air; sideways it pushes everyone, less if they crouch. */
export class Fan extends Element<typeof Fan.fields, State> {
  static readonly type = "fan";
  static readonly label = "Fan";
  static readonly body = "trigger";
  static readonly fields = {
    width: number(4, { min: 1, max: 60, unit: "m" }),
    height: number(8, { min: 1, max: 30, unit: "m" }),
    wind: number(14, { min: 1, max: 30, unit: "m/s" }),
    direction: choice("up", ["up", "left", "right"]),
  };

  get shape(): Box {
    return new Box(this.props.width, this.props.height);
  }

  get #blowsUp(): boolean {
    return this.props.direction === "up";
  }

  override initialState(): State {
    return { frame: 0 };
  }

  override onTick({ state, tick }: HookContext<State>): void {
    state.frame = Math.floor(tick / TICKS_PER_FRAME) % FRAMES;
  }

  override onContact({ rider }: HookContext): void {
    if (this.#blowsUp) {
      rider.lift(Math.max(0, this.props.wind - rider.climb) * LIFT_GRIP * TICK_DT);
    } else {
      const wind = this.props.direction === "right" ? this.props.wind : -this.props.wind;
      const grip = rider.ducked ? DUCKED_GRIP : STANDING_GRIP;
      rider.push((wind - rider.speed) * grip * TICK_DT);
    }
  }

  paint(brush: Brush, { frame }: Readonly<State>): void {
    const { width, height, direction } = this.props;
    const [across, along] = this.#blowsUp ? [width, height] : [height, width];
    const spin = Math.abs(1 - (frame % 4) / 2);

    /** Draws a box given across and along the wind. */
    const box = (a: number, b: number, sizeA: number, sizeB: number, color: number): void => {
      if (this.#blowsUp) brush.rect(a - width / 2, b, sizeA, sizeB, color, 0.05);
      else if (direction === "right") brush.rect(b - width / 2, a, sizeB, sizeA, color, 0.05);
      else brush.rect(width / 2 - b - sizeB, a, sizeB, sizeA, color, 0.05);
    };

    const streaks = Math.max(1, Math.floor(across / STREAK_GAP));
    for (let i = 0; i < streaks; i++) {
      const lap = (frame / FRAMES + i * 0.37) % 1;
      const start = HOUSING + lap * (along - HOUSING);
      const length = Math.min(STREAK_LENGTH, along - start);
      if (length > 0.1) box(((i + 0.5) * across) / streaks, start, 0.06, length, 0xc9f2ff);
    }
    // Updrafts sit in gaps, so the housing is drawn up where a rider on the roof can see it.
    const base = this.#blowsUp ? along * 0.48 : 0;
    box(0, base, across, HOUSING, 0x39406a);
    const blade = across * (0.2 + 0.7 * spin);
    box((across - blade) / 2, base + HOUSING - 0.12, blade, 0.1, 0x9fe8ff);
  }
}

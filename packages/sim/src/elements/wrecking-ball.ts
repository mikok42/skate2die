import { TICK_HZ } from "@skate2die/content";
import { cosine, sine } from "../math.ts";
import { Ball, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

const DEGREES = 360;
const FRAME_COLOR = 0x4a5078;

type State = {
  /** Swing away from the middle, in turns. Kept so the chain can be drawn. */
  turn: number;
};

/** Swings on a chain above its place and crashes the rider. */
export class WreckingBall extends Element<typeof WreckingBall.fields, State> {
  static readonly type = "wrecking-ball";
  static readonly label = "Wrecking ball";
  static readonly body = "obstacle";
  static readonly fields = {
    radius: number(0.8, { min: 0.3, max: 3, unit: "m" }),
    chain: number(5.5, { min: 1, max: 20, step: 0.5, unit: "m" }),
    swing: number(60, { min: 5, max: 85, step: 5, unit: "°" }),
    seconds: number(3, { min: 0.8, max: 20, unit: "s" }),
    start: number(0, { min: 0, max: 1, step: 0.05 }),
  };

  get shape(): Ball {
    return new Ball(this.props.radius);
  }

  /** From the lowest point of the ball up to the hinge. */
  get #height(): number {
    return this.props.chain + this.props.radius * 2;
  }

  override initialState(): State {
    return { turn: 0 };
  }

  override onTick({ self, state, tick }: HookContext<State>): void {
    const { swing, seconds, start } = this.props;
    const turn = (swing / DEGREES) * sine(tick / (seconds * TICK_HZ) + start);
    state.turn = turn;
    self.moveTo(this.#height * sine(turn), this.#height * (1 - cosine(turn)));
  }

  override onCollision({ rider }: HookContext): void {
    rider.crash();
  }

  override paintBase(brush: Brush): void {
    const top = this.#height;
    const foot = top * 0.42;
    for (const side of [-1, 1]) {
      brush.polygon([{ x: side * 0.15, y: top }, { x: side * 0.4, y: top }, { x: side * foot, y: 0 }, { x: side * (foot - 0.22), y: 0 }], FRAME_COLOR);
    }
    brush.rect(-0.5, top - 0.15, 1, 0.3, FRAME_COLOR, 0.1);
  }

  paint(brush: Brush, { turn }: Readonly<State>): void {
    const { radius } = this.props;
    const reach = this.#height;
    const hingeX = -reach * sine(turn);
    const hingeY = reach * cosine(turn);
    for (let along = radius * 2; along < reach - 0.1; along += 0.3) {
      const share = along / reach;
      brush.circle(hingeX * share, hingeY * share, 0.07, 0xb9c0dc);
    }
    brush.circle(hingeX, hingeY, 0.18, 0xffd166);
    brush.circle(0, radius, radius, 0xff4d5e);
    brush.circle(0, radius, radius * 0.82, 0x2a2d3e);
    brush.circle(-radius * 0.3, radius * 1.3, radius * 0.2, 0x8c93b5);
  }
}

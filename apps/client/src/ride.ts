import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { cloneWorld, createWorld, type ElementState, type Level, lerp, Rope, type ScoreModelId, stepWorld, type World } from "@skate2die/sim";
import { interpolateView, snapshotView, type ViewState } from "./view-state.ts";

export type RideView = {
  rider: ViewState;
  elements: ElementState[];
  ropeHeld: boolean;
};

/** One run through a level: the simulated world plus what to draw between its ticks. */
export class Ride {
  readonly level: Level;
  #world: World;
  #input: Input = EMPTY_INPUT;
  #model: ScoreModelId;

  constructor(level: Level, model: ScoreModelId = "variety") {
    this.level = level;
    this.#model = model;
    this.#world = createWorld(1, level, this.#model);
  }

  get world(): Readonly<World> {
    return this.#world;
  }

  restart(model: ScoreModelId = this.#model): void {
    this.#model = model;
    this.#world = createWorld(1, this.level, this.#model);
  }

  step(input: Input): void {
    this.#input = input;
    stepWorld(this.#world, input, this.level);
  }

  /** The view `alpha` of a tick ahead, simulated on a copy so that drawing never lags behind the input. */
  viewAhead(alpha: number): RideView {
    const now = this.#world;
    const next = cloneWorld(now);
    stepWorld(next, this.#input, this.level);
    return {
      rider: interpolateView(
        snapshotView(now.player, new Rope(now, this.level), now.score.poseShove),
        snapshotView(next.player, new Rope(next, this.level), next.score.poseShove),
        alpha,
      ),
      elements: now.elements.map((state, i) => ({
        ...state,
        dx: lerp(state.dx, next.elements[i]!.dx, alpha),
        dy: lerp(state.dy, next.elements[i]!.dy, alpha),
      })),
      ropeHeld: this.#input.rope,
    };
  }
}

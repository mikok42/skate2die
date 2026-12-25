import { type Point, TICK_HZ, type Track } from "@skate2die/content";
import { BEHAVIOURS } from "../behaviours/index.ts";
import { ELEMENTS } from "../elements/index.ts";
import { rotate } from "../math.ts";
import type { AnyBehaviour } from "../scripting/behaviour.ts";
import type { AnyElement, Body } from "../scripting/element.ts";
import { ElementHandle, type PlacementState } from "../scripting/element-handle.ts";
import { Frame } from "../scripting/frame.ts";
import type { Rider } from "../scripting/rider.ts";
import type { AnyScript, HookContext, HookName, ScriptState } from "../scripting/script.ts";
import type { ElementData } from "./format.ts";

/** All mutable state of one element in a level. Plain JSON. */
export type ElementState = PlacementState & {
  own: ScriptState;
  behaviours: ScriptState[];
};

export function cloneElementState(state: ElementState): ElementState {
  return { ...state, own: { ...state.own }, behaviours: state.behaviours.map((own) => ({ ...own })) };
}

/** The top of a platform at one moment. */
export type Deck = {
  readonly id: string;
  readonly left: number;
  readonly right: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
};

function isSolid({ asleep, loose }: ElementState): boolean {
  return asleep === 0 && !loose;
}

type Surroundings = Pick<HookContext, "rider" | "tick" | "random">;

/** An element at its place in a level, together with the behaviours attached to it. */
export class PlacedElement {
  readonly id: string;
  readonly type: string;
  readonly element: AnyElement;
  readonly frame: Frame;
  readonly body: Body;
  readonly #behaviours: readonly AnyBehaviour[];

  constructor(data: ElementData, track: Track) {
    this.id = data.id;
    this.type = data.type;
    this.element = ELEMENTS.create(data.type, data.props);
    this.body = ELEMENTS.get(data.type).body;
    this.#behaviours = data.behaviours.map(({ type, props }) => BEHAVIOURS.create(type, props));
    this.frame = this.body === "surface" ? Frame.onGround(data, track) : new Frame(data);
  }

  get isPlatform(): boolean {
    return this.body === "platform";
  }

  initialState(): ElementState {
    return {
      touching: false,
      asleep: 0,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      turn: 0,
      loose: false,
      own: this.element.initialState(),
      behaviours: this.#behaviours.map((behaviour) => behaviour.initialState()),
    };
  }

  /** Where the element's origin is now. */
  position({ dx, dy }: PlacementState): Point {
    return { x: this.frame.x + dx, y: this.frame.y + dy };
  }

  /** Runs one tick: the element's own hooks first, then its behaviours in the order the level lists them. */
  step(state: ElementState, surroundings: Surroundings): void {
    const call = this.#caller(state, surroundings);

    if (state.asleep > 0) state.asleep -= 1;
    const { dx, dy } = state;
    call("onTick");
    this.#noteMove(state, state.dx - dx, state.dy - dy, surroundings.rider);

    const wasTouching = state.touching;
    state.touching = this.#touches(surroundings.rider, state);
    if (state.touching) {
      if (!wasTouching) {
        call("onContactStart");
        if (this.body === "obstacle") call("onCollision");
        if (this.body === "trigger") call("onTriggerEnter");
      }
      call("onContact");
    } else if (wasTouching) {
      call("onContactEnd");
      if (this.body === "trigger") call("onTriggerExit");
    }
  }

  /** Where the rider can stand on a platform right now. Null for every other element. */
  deck(state: ElementState): Deck | null {
    if (!this.isPlatform || !isSolid(state)) return null;
    const { left, right, top } = this.element.shape.bounds;
    const { x, y } = this.position(state);
    return { id: this.id, left: x + left, right: x + right, y: y + top, vx: state.vx, vy: state.vy };
  }

  /** A platform takes along the rider who stands on it. */
  #noteMove(state: ElementState, dx: number, dy: number, rider: Rider): void {
    state.vx = dx * TICK_HZ;
    state.vy = dy * TICK_HZ;
    if (this.isPlatform && isSolid(state) && rider.isOn(this.id)) rider.carry(dx, dy);
  }

  #touches(rider: Rider, state: ElementState): boolean {
    if (!rider.isRiding || !isSolid(state)) return false;
    if (this.isPlatform) return rider.isOn(this.id);
    const local = this.frame.toLocal({ x: rider.x - state.dx, y: rider.y - state.dy });
    return this.element.shape.touches(state.turn === 0 ? local : rotate(local, -state.turn));
  }

  #caller(state: ElementState, surroundings: Surroundings): (hook: HookName) => void {
    const self = new ElementHandle(this.frame, state);
    const cast: [AnyScript, HookContext][] = [
      [this.element, { ...surroundings, self, state: state.own }],
      ...this.#behaviours.map((behaviour, i): [AnyScript, HookContext] => [
        behaviour,
        { ...surroundings, self, state: state.behaviours[i]! },
      ]),
    ];
    return (hook) => {
      for (const [script, ctx] of cast) script[hook](ctx);
    };
  }
}

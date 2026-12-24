import type { ElementHandle } from "./element-handle.ts";
import type { Fields, Props } from "./fields.ts";
import type { Rider } from "./rider.ts";

/** Flat JSON values only, so the world can be snapshotted, restored and hashed. */
export type ScriptState = Record<string, number | boolean | string>;

export type NoState = Record<string, never>;

export type HookContext<S extends ScriptState = ScriptState> = {
  readonly rider: Rider;
  /** The element this script runs on. */
  readonly self: ElementHandle;
  /** This script's own memory, part of the world state. Change it in place. */
  readonly state: S;
  readonly tick: number;
  /** Seeded replacement for Math.random, in [0, 1). */
  random(): number;
};

/**
 * What elements and behaviours have in common: properties from the level file and hooks to override.
 *
 * Instances are frozen and shared by every copy of the world, so anything that changes during a ride
 * belongs in `state`, never in a field of the class. Declare a state type and override `initialState` together.
 */
export abstract class Script<F extends Fields = Fields, S extends ScriptState = NoState> {
  readonly props: Props<F>;

  constructor(props: Props<F>) {
    this.props = props;
  }

  initialState(): S {
    return {} as S;
  }

  /** Every tick, touched or not. */
  onTick(_ctx: HookContext<S>): void {}

  /** First tick of a touch, for any element. */
  onContactStart(_ctx: HookContext<S>): void {}

  /** Every tick of a touch, including the first. */
  onContact(_ctx: HookContext<S>): void {}

  /** First tick after a touch. A crash also ends it. */
  onContactEnd(_ctx: HookContext<S>): void {}

  /** The rider ran into an element whose body is "obstacle". Runs after onContactStart. */
  onCollision(_ctx: HookContext<S>): void {}

  /** The rider entered an element whose body is "trigger". Runs after onContactStart. */
  onTriggerEnter(_ctx: HookContext<S>): void {}

  /** The rider left an element whose body is "trigger". Runs after onContactEnd. */
  onTriggerExit(_ctx: HookContext<S>): void {}
}

export type AnyScript = Script<Fields, ScriptState>;

export type HookName = Extract<keyof Script, `on${string}`>;

/** The static side every script class declares. */
export type ScriptClass<T extends AnyScript = AnyScript> = {
  /** Id used in level files. Renaming it breaks saved levels. */
  readonly type: string;
  readonly label: string;
  readonly fields: Fields;
  new (props: never): T;
};

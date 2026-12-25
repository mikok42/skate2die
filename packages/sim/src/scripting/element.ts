import type { Brush } from "./brush.ts";
import type { Fields } from "./fields.ts";
import { type NoState, Script, type ScriptClass, type ScriptState } from "./script.ts";
import type { Shape } from "./shape.ts";

/**
 * How the rider meets an element.
 * - obstacle: something to hit; adds onCollision
 * - surface: lies on the track and follows its slope
 * - platform: a deck to land on and ride; it carries the rider along and is open from below
 * - trigger: a zone to ride through; adds onTriggerEnter and onTriggerExit
 *
 * Only a platform holds the rider up. For all others the hooks decide what happens.
 */
export type Body = "obstacle" | "surface" | "platform" | "trigger";

/** One type of thing that can be placed in a level. */
export abstract class Element<F extends Fields = Fields, S extends ScriptState = NoState> extends Script<F, S> {
  abstract get shape(): Shape;

  /** Whether the rider's rope can catch the element. It ties to the origin, from anywhere the shape is touched. */
  get holdsRope(): boolean {
    return false;
  }

  /**
   * Whether the rope can catch the element's outline. Solid by default, so a new element needs no extra code.
   * Set it to false to opt out. A trigger is not solid unless it says so.
   */
  get catchesRope(): boolean {
    return true;
  }

  /** Draws the element around its origin, the bottom centre. Must not change `state`. */
  abstract paint(brush: Brush, state: Readonly<S>): void;

  /** Draws what stays in place behind the element while it moves, such as a rail. */
  paintBase(_brush: Brush): void {}
}

export type AnyElement = Element<Fields, ScriptState>;

export type ElementClass = ScriptClass<AnyElement> & { readonly body: Body };

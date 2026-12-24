import type { Fields } from "./fields.ts";
import { type NoState, Script, type ScriptClass, type ScriptState } from "./script.ts";

/** A reusable script that a level attaches to any element. */
export abstract class Behaviour<F extends Fields = Fields, S extends ScriptState = NoState> extends Script<F, S> {}

export type AnyBehaviour = Behaviour<Fields, ScriptState>;

export type BehaviourClass = ScriptClass<AnyBehaviour>;

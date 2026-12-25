import { type ElementClass, Registry } from "../scripting/index.ts";
import { Barrier } from "./barrier.ts";
import { BoostPad } from "./boost-pad.ts";
import { BouncyPad } from "./bouncy-pad.ts";
import { Checkpoint } from "./checkpoint.ts";
import { Cone } from "./cone.ts";
import { Crate } from "./crate.ts";
import { FinishLine } from "./finish-line.ts";
import { GrappleHook } from "./grapple-hook.ts";

/** Every element type. The order is the order of the editor palette. */
export const ELEMENTS = new Registry<ElementClass>([
  Crate,
  Cone,
  Barrier,
  BoostPad,
  BouncyPad,
  GrappleHook,
  Checkpoint,
  FinishLine,
]);

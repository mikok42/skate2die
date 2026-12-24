import { type BehaviourClass, Registry } from "../scripting/index.ts";
import { BoostOnContact } from "./boost-on-contact.ts";
import { LaunchOnContact } from "./launch-on-contact.ts";
import { Patrol } from "./patrol.ts";
import { VanishOnContact } from "./vanish-on-contact.ts";

/** Every behaviour that a level can attach to an element. */
export const BEHAVIOURS = new Registry<BehaviourClass>([
  BoostOnContact,
  LaunchOnContact,
  VanishOnContact,
  Patrol,
]);

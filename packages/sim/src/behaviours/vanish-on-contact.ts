import { TICK_HZ } from "@skate2die/content";
import { Behaviour, type HookContext, number } from "../scripting/index.ts";

/** The element disappears once touched and comes back later. */
export class VanishOnContact extends Behaviour<typeof VanishOnContact.fields> {
  static readonly type = "vanish-on-contact";
  static readonly label = "Vanish on contact";
  static readonly fields = {
    seconds: number(3, { min: 0.1, max: 60, unit: "s" }),
  };

  override onContactStart({ self }: HookContext): void {
    self.sleep(this.props.seconds * TICK_HZ);
  }
}

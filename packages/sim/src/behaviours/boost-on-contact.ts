import { Behaviour, type HookContext, number } from "../scripting/index.ts";

export class BoostOnContact extends Behaviour<typeof BoostOnContact.fields> {
  static readonly type = "boost-on-contact";
  static readonly label = "Boost on contact";
  static readonly fields = {
    power: number(5, { min: -18, max: 18, unit: "m/s" }),
  };

  override onContactStart({ rider }: HookContext): void {
    rider.push(this.props.power);
  }
}

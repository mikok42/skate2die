import { Behaviour, type HookContext, number } from "../scripting/index.ts";

export class LaunchOnContact extends Behaviour<typeof LaunchOnContact.fields> {
  static readonly type = "launch-on-contact";
  static readonly label = "Launch on contact";
  static readonly fields = {
    strength: number(10, { min: 2, max: 22, unit: "m/s" }),
  };

  override onContactStart({ rider }: HookContext): void {
    rider.launch(this.props.strength);
  }
}

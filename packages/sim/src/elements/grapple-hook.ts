import { type Brush, Element, number, Reach } from "../scripting/index.ts";

/** Hangs above the track for the rider's rope to catch. */
export class GrappleHook extends Element<typeof GrappleHook.fields> {
  static readonly type = "grapple-hook";
  static readonly label = "Hook";
  static readonly body = "trigger";
  static readonly fields = {
    range: number(9, { min: 3, max: 20, step: 0.5, unit: "m" }),
  };

  get shape(): Reach {
    return new Reach(this.props.range, { left: -0.5, right: 0.5, bottom: -0.25, top: 1.7 });
  }

  override get holdsRope(): boolean {
    return true;
  }

  override get catchesRope(): boolean {
    return false;
  }

  paint(brush: Brush): void {
    brush.rect(-0.03, 0.2, 0.06, 0.6, 0x3a3f4b);
    brush.circle(0, 1.2, 0.48, 0xff5d73);
    brush.circle(-0.16, 1.36, 0.12, 0xffb3bf);
    brush.circle(0, 0, 0.24, 0xffd166);
    brush.circle(0, 0, 0.12, 0x22262e);
  }
}

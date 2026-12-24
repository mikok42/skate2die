import { Trick } from "./trick.ts";

export class Heelflip extends Trick {
  readonly id = "heelflip";
  readonly name = "Heelflip";
  readonly basePoints = 120;
  readonly duration = 18;
  readonly channel = "roll";

  protected poseAt(progress: number): { flip: number } {
    return { flip: -progress };
  }
}

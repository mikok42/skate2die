import { Trick } from "./trick.ts";

export class Kickflip extends Trick {
  readonly id = "kickflip";
  readonly name = "Kickflip";
  readonly basePoints = 100;
  readonly duration = 18;
  readonly channel = "roll";

  protected poseAt(progress: number): { flip: number } {
    return { flip: progress };
  }
}

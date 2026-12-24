import { Trick } from "./trick.ts";

export class Grab extends Trick {
  readonly id = "grab";
  readonly name = "Grab";
  readonly basePoints = 50;
  readonly duration = 12;
  readonly channel = "hands";
  override readonly held = true;

  protected poseAt(progress: number): { grab: number } {
    return { grab: progress };
  }
}

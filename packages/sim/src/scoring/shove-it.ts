import { Trick } from "./trick.ts";

export class ShoveIt extends Trick {
  readonly id = "shove-it";
  readonly name = "Shove-it";
  readonly basePoints = 80;
  readonly duration = 14;
  readonly channel = "yaw";

  protected poseAt(progress: number): { shove: number } {
    return { shove: progress };
  }
}

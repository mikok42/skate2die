export type TrickId = "kickflip" | "heelflip" | "shove-it" | "grab";

/** A grab can run with a board trick. A flip and a shove-it cannot. The same channel queues. */
export type TrickChannel = "roll" | "yaw" | "hands";

export type TrickPose = {
  /** Board roll, in turns. Kickflip and heelflip use opposite signs. */
  flip: number;
  /** Board yaw, in turns. */
  shove: number;
  grab: number;
};

/** One air trick: its name, base points, how long it takes, and the pose it draws. */
export abstract class Trick {
  abstract readonly id: TrickId;
  abstract readonly name: string;
  abstract readonly basePoints: number;
  abstract readonly duration: number;
  abstract readonly channel: TrickChannel;
  /** Grab stays up while the key is held; the others play out on their own. */
  readonly held: boolean = false;

  pose(progress: number): TrickPose {
    const t = Math.max(0, Math.min(1, progress));
    return { flip: 0, shove: 0, grab: 0, ...this.poseAt(t) };
  }

  protected abstract poseAt(progress: number): Partial<TrickPose>;
}

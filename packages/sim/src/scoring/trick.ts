export type TrickId = "kickflip" | "heelflip" | "shove-it" | "grab";

/** Tricks on different channels can run together. The same channel queues. */
export type TrickChannel = "roll" | "yaw" | "hands";

export type TrickPose = {
  /** Board roll, in turns. Kickflip and heelflip use opposite signs. */
  flip: number;
  /** Board yaw, in turns. */
  shove: number;
  grab: number;
};

/** What landing does when this trick is still unfinished. */
export type UnfinishedLanding = "keep" | "bail";

/** One air trick: its name, base points, how long it takes, and the pose it draws. */
export abstract class Trick {
  abstract readonly id: TrickId;
  abstract readonly name: string;
  abstract readonly basePoints: number;
  abstract readonly duration: number;
  abstract readonly channel: TrickChannel;
  /** Grab stays up while the key is held; the others play out on their own. */
  readonly held: boolean = false;
  /** Default: unfinished at landing scores nothing and the ride continues. */
  readonly unfinishedLanding: UnfinishedLanding = "keep";

  pose(progress: number): TrickPose {
    const t = Math.max(0, Math.min(1, progress));
    return { flip: 0, shove: 0, grab: 0, ...this.poseAt(t) };
  }

  protected abstract poseAt(progress: number): Partial<TrickPose>;
}

import { blendPoses, coast, type RiderPose } from "../rider-pose.ts";

/** How long a rider keeps moving when snapshots stop coming: about 100 ms. */
const COAST_TICKS = 6;
const REMEMBERED = 64;

/** The recent poses of another rider, and the pose at any moment between them. */
export class RivalTrack {
  readonly #samples: { readonly tick: number; readonly pose: RiderPose }[] = [];

  /** Ticks must grow. */
  add(tick: number, pose: RiderPose): void {
    this.#samples.push({ tick, pose });
    if (this.#samples.length > REMEMBERED) this.#samples.shift();
  }

  /** Needs at least one pose. */
  at(tick: number): RiderPose {
    const next = this.#samples.findIndex((sample) => sample.tick > tick);
    if (next === 0) return this.#samples[0]!.pose;
    if (next === -1) {
      const last = this.#samples.at(-1)!;
      return coast(last.pose, Math.min(COAST_TICKS, tick - last.tick));
    }
    const a = this.#samples[next - 1]!;
    const b = this.#samples[next]!;
    const ticks = b.tick - a.tick;
    return blendPoses(a.pose, b.pose, (tick - a.tick) / ticks, ticks);
  }
}

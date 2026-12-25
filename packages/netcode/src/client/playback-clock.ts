import { SNAPSHOT_TICKS, TICK_MS } from "../timing.ts";

/** Two seconds of snapshots. */
const REMEMBERED = 64;
/** The share of snapshots that come in time. Waiting for the very last ones would show everyone too late. */
const IN_TIME = 0.95;
/** How much faster or slower than real time the picture may run while the delay changes. */
const DRIFT = 0.05;
/** A larger error, for example after a lost connection, is not worth catching up with. */
const JUMP_MS = 250;

/**
 * Decides which server tick to show others at. It stays just far enough behind for the next snapshot to have come,
 * and follows the connection as it gets better or worse.
 */
export class PlaybackClock {
  #lags: number[] = [];
  #delay = Number.POSITIVE_INFINITY;
  #lastRead = 0;

  arrived(tick: number, now: number): void {
    this.#lags.push(now - tick * TICK_MS);
    if (this.#lags.length > REMEMBERED) this.#lags.shift();
  }

  /** A fraction of a tick, or null before the first snapshot. */
  read(now: number): number | null {
    if (this.#lags.length === 0) return null;
    const wanted = this.#usualLag() + SNAPSHOT_TICKS * TICK_MS;
    const error = wanted - this.#delay;
    const step = Math.max(0, now - this.#lastRead) * DRIFT;
    this.#delay = Math.abs(error) > JUMP_MS ? wanted : this.#delay + Math.max(-step, Math.min(step, error));
    this.#lastRead = now;
    return (now - this.#delay) / TICK_MS;
  }

  #usualLag(): number {
    const sorted = this.#lags.toSorted((a, b) => a - b);
    return sorted[Math.floor((sorted.length - 1) * IN_TIME)]!;
  }
}

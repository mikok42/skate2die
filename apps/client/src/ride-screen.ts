import { TICK_DT } from "@skate2die/content";
import type { Input } from "@skate2die/protocol";
import type { Level, ScoreModelId, World } from "@skate2die/sim";
import type { Hud } from "./hud.ts";
import { InputBuffer } from "./input.ts";
import type { Renderer } from "./render.ts";
import { Ride } from "./ride.ts";
import type { Setting } from "./settings.ts";

const MODEL_KEYS: Record<string, ScoreModelId> = {
  Digit1: "variety",
  Digit2: "chain",
  Digit3: "pairs",
};

const MAX_FRAME_SECONDS = 0.1;
const FPS_WINDOW_MS = 250;

/** Decides what the rider does in the next tick. */
export interface Driver {
  sample(now: number, world: Readonly<World>): Input;
  /** Whether the last sample asked for a restart. */
  readonly restartPressed: boolean;
}

/** Runs a ride on screen: a driver in, fixed ticks, picture and HUD out. */
export class RideScreen {
  readonly #renderer: Renderer;
  readonly #hud: Hud;
  readonly #scoring: Setting<ScoreModelId>;
  #session: AbortController | null = null;
  #keyboard: AbortController | null = null;
  #ride: Ride | null = null;
  /** Time stands still without one. */
  #driver: Driver | null = null;

  constructor(renderer: Renderer, hud: Hud, scoring: Setting<ScoreModelId>) {
    this.#renderer = renderer;
    this.#hud = hud;
    this.#scoring = scoring;
  }

  /** The player rides with the keyboard, unless there is another driver. */
  start(level: Level, driver?: Driver): void {
    this.stop();
    this.#session = new AbortController();
    this.#ride = new Ride(level, this.#scoring.value);
    this.#renderer.showLevel(level);
    if (driver) this.#driver = driver;
    else this.resume();
    this.#run(this.#ride, this.#session.signal);
  }

  stop(): void {
    this.pause();
    this.#session?.abort();
    this.#session = null;
    this.#ride = null;
  }

  /** Stops the time and lets go of the keyboard. The picture stays. */
  pause(): void {
    this.#keyboard?.abort();
    this.#keyboard = null;
    this.#driver = null;
  }

  /** Gives the player the keyboard with no keys held, whatever was pressed before. */
  resume(): void {
    this.pause();
    const input = new InputBuffer();
    const { signal } = (this.#keyboard = new AbortController());
    input.bind(window, signal);
    window.addEventListener("keydown", (event) => this.#onModelKey(event), { signal });
    this.#driver = input;
    // One run is scored by one model, so another choice made during the pause starts a new run.
    if (this.#ride?.world.score.model !== this.#scoring.value) this.restart();
  }

  restart(): void {
    this.#ride?.restart(this.#scoring.value);
  }

  #onModelKey(event: KeyboardEvent): void {
    const model = MODEL_KEYS[event.code];
    if (!model || event.repeat) return;
    this.#scoring.value = model;
    this.restart();
  }

  #run(ride: Ride, signal: AbortSignal): void {
    let last = performance.now();
    let behind = 0;
    let fps = 0;
    let frames = 0;
    let fpsSince = last;

    const frame = (now: number): void => {
      if (signal.aborted) return;
      const frameMs = now - last;
      last = now;
      frames += 1;
      if (now - fpsSince >= FPS_WINDOW_MS) {
        fps = (frames * 1000) / (now - fpsSince);
        frames = 0;
        fpsSince = now;
      }

      const driver = this.#driver;
      if (driver) behind += Math.min(MAX_FRAME_SECONDS, frameMs / 1000);
      while (driver && behind >= TICK_DT) {
        const sample = driver.sample(now, ride.world);
        if (driver.restartPressed) ride.restart();
        ride.step(sample);
        behind -= TICK_DT;
      }

      this.#renderer.draw(ride.viewAhead(behind / TICK_DT), ride.world);
      this.#hud.update(ride.world, { fps, frameMs });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}

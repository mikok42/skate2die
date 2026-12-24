import { TICK_DT } from "@skate2die/content";
import type { Level } from "@skate2die/sim";
import type { Hud } from "./hud.ts";
import { InputBuffer } from "./input.ts";
import type { Renderer } from "./render.ts";
import { Ride } from "./ride.ts";

const MAX_FRAME_SECONDS = 0.1;
const FPS_WINDOW_MS = 250;

/** Runs a ride on screen: keyboard in, fixed ticks, picture and HUD out. */
export class RideScreen {
  readonly #renderer: Renderer;
  readonly #hud: Hud;
  #session: AbortController | null = null;

  constructor(renderer: Renderer, hud: Hud) {
    this.#renderer = renderer;
    this.#hud = hud;
  }

  start(level: Level): void {
    this.stop();
    const session = new AbortController();
    this.#session = session;

    const input = new InputBuffer();
    input.bind(window, session.signal);
    this.#renderer.showLevel(level);
    this.#run(new Ride(level), input, session.signal);
  }

  stop(): void {
    this.#session?.abort();
    this.#session = null;
  }

  #run(ride: Ride, input: InputBuffer, signal: AbortSignal): void {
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

      behind += Math.min(MAX_FRAME_SECONDS, frameMs / 1000);
      while (behind >= TICK_DT) {
        const sample = input.sample(now);
        if (input.restartPressed) ride.restart();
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

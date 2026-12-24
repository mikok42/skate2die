import type { Settings } from "../settings.ts";

const FADE_SECONDS = 0.05;

/**
 * An MP3, because every browser decodes it. MP3 decoders add a different bit of silence at the edges, so the file
 * begins with the last `loopStart` seconds of the loop and ends with the first ones. The seam then falls inside the music.
 */
export type Track = {
  readonly url: string;
  readonly loopStart: number;
  readonly loopSeconds: number;
};

/** Plays one track in a loop, as loud as the settings say. Loads it only when it is first needed. */
export class Music {
  readonly #track: Track;
  readonly #settings: Settings;

  constructor(track: Track, settings: Settings) {
    this.#track = track;
    this.#settings = settings;
  }

  /** Browsers allow sound only after the player clicks or presses a key. Some keys, such as Esc, do not count. */
  startOnFirstAction(target: Window): void {
    const waiting = new AbortController();
    const start = (event: Event): void => {
      // Older browsers cannot tell. A click always counts, also one made with Enter or Space.
      const counts = navigator.userActivation?.isActive ?? event.type === "click";
      if (!counts) return;
      waiting.abort();
      this.#start();
    };
    for (const type of ["keydown", "pointerdown", "click"]) {
      target.addEventListener(type, start, { capture: true, signal: waiting.signal });
    }
  }

  #start(): void {
    const { music, musicVolume } = this.#settings;
    const context = new AudioContext();
    const volume = new GainNode(context, { gain: loudness(musicVolume.value) });
    volume.connect(context.destination);

    let isLoaded = false;
    const update = (): void => {
      const isPlaying = music.value && !document.hidden;
      void (isPlaying ? context.resume() : context.suspend());
      if (!isPlaying || isLoaded) return;
      isLoaded = true;
      this.#loop(context, volume).catch((error: unknown) => console.warn("The music cannot be played", error));
    };
    music.onChange(update);
    document.addEventListener("visibilitychange", update);
    musicVolume.onChange(() => {
      volume.gain.setTargetAtTime(loudness(musicVolume.value), context.currentTime, FADE_SECONDS);
    });
    update();
  }

  /** A decoded buffer loops without the gap an `<audio>` element leaves. */
  async #loop(context: AudioContext, output: AudioNode): Promise<void> {
    const { url, loopStart, loopSeconds } = this.#track;
    const response = await fetch(url);
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    const loopEnd = loopStart + loopSeconds;
    const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart, loopEnd });
    source.connect(output);
    source.start(0, loopStart);
  }
}

/** Squared, because hearing is not linear: half the slider should sound about half as loud. */
function loudness(percent: number): number {
  return (percent / 100) ** 2;
}

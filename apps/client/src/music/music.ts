import type { Settings } from "../settings.ts";

const FADE_SECONDS = 0.05;

/** Plays one track in a loop, as loud as the settings say. Loads it only when it is first needed. */
export class Music {
  readonly #url: string;
  readonly #settings: Settings;

  constructor(url: string, settings: Settings) {
    this.#url = url;
    this.#settings = settings;
  }

  /** Browsers allow sound only after the player clicks or presses a key. Some keys, such as Esc, do not count. */
  startOnFirstAction(target: Window): void {
    const waiting = new AbortController();
    const start = (): void => {
      if (!navigator.userActivation.isActive) return;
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
    const response = await fetch(this.#url);
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    const source = new AudioBufferSourceNode(context, { buffer, loop: true });
    source.connect(output);
    source.start();
  }
}

/** Squared, because hearing is not linear: half the slider should sound about half as loud. */
function loudness(percent: number): number {
  return (percent / 100) ** 2;
}

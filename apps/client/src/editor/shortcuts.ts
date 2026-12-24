export type Shortcut = {
  /** `KeyboardEvent.code`, with "Mod+" for Cmd or Ctrl and "Shift+" before it. */
  readonly keys: readonly string[];
  /** Shown to the user. */
  readonly display: string;
  readonly label: string;
  readonly run: () => void;
  /** Also works while riding the level. */
  readonly whilePlaying?: boolean;
};

export class Shortcuts {
  readonly all: readonly Shortcut[];
  readonly #isPlaying: () => boolean;

  constructor(all: readonly Shortcut[], isPlaying: () => boolean) {
    this.all = all;
    this.#isPlaying = isPlaying;
  }

  bind(target: Window): void {
    target.addEventListener("keydown", (event) => {
      const keys = keysOf(event);
      if (isTyping(event.target) && !keys.startsWith("Mod+")) return;
      const shortcut = this.all.find((candidate) => candidate.keys.includes(keys));
      if (!shortcut || (this.#isPlaying() && !shortcut.whilePlaying)) return;
      event.preventDefault();
      shortcut.run();
    });
  }
}

function keysOf(event: KeyboardEvent): string {
  const mod = event.metaKey || event.ctrlKey ? "Mod+" : "";
  const shift = event.shiftKey ? "Shift+" : "";
  return mod + shift + event.code;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement;
}

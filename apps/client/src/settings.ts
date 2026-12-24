import { type ScoreModelId, scoreModels } from "@skate2die/sim";

export type SettingStorage = Pick<Storage, "getItem" | "setItem">;

/** One option. Remembers its value in the storage and tells its listeners when it changes. */
export class Setting<T extends boolean | number | string> {
  readonly #storage: SettingStorage | null;
  readonly #key: string;
  readonly #listeners: (() => void)[] = [];
  #value: T;

  /** A stored value that `accepts` refuses, for example one from an older version, gives way to `initial`. */
  constructor(storage: SettingStorage | null, name: string, initial: T, accepts: (value: T) => boolean = () => true) {
    this.#storage = storage;
    this.#key = `skate2die.${name}`;
    const stored = parse(storage?.getItem(this.#key));
    this.#value = typeof stored === typeof initial && accepts(stored as T) ? (stored as T) : initial;
  }

  get value(): T {
    return this.#value;
  }

  set value(value: T) {
    this.#value = value;
    this.#storage?.setItem(this.#key, JSON.stringify(value));
    for (const listener of this.#listeners) listener();
  }

  onChange(listener: () => void): void {
    this.#listeners.push(listener);
  }
}

/** What the player chose in Options. A new option is one more `Setting` here and one more row in `optionsPage`. */
export class Settings {
  readonly music: Setting<boolean>;
  /** In percent. */
  readonly musicVolume: Setting<number>;
  readonly scoring: Setting<ScoreModelId>;

  constructor(storage: SettingStorage | null) {
    this.music = new Setting(storage, "music", true);
    this.musicVolume = new Setting(storage, "music-volume", 60, (volume) => volume >= 0 && volume <= 100);
    // A new key, so an older saved Chain or Pairs choice does not override Variety.
    this.scoring = new Setting<ScoreModelId>(storage, "scoring-v2", "variety", (id) => scoreModels().some((model) => model.id === id));
  }
}

/** Null when the browser blocks site data. Options then last until the page closes. */
export function siteStorage(): SettingStorage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function parse(json: string | null | undefined): unknown {
  try {
    return JSON.parse(json ?? "null");
  } catch {
    return null;
  }
}

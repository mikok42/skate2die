import { describe, expect, it } from "vitest";
import { Settings, type SettingStorage } from "./settings.ts";

function storage(entries: Record<string, string> = {}): SettingStorage {
  const items = new Map(Object.entries(entries));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

describe("settings", () => {
  it("start with music on", () => {
    const settings = new Settings(storage());
    expect(settings.music.value).toBe(true);
    expect(settings.musicVolume.value).toBe(60);
  });

  it("are remembered between visits", () => {
    const site = storage();
    const before = new Settings(site);
    before.music.value = false;
    before.musicVolume.value = 25;
    before.scoring.value = "pairs";

    const after = new Settings(site);
    expect(after.music.value).toBe(false);
    expect(after.musicVolume.value).toBe(25);
    expect(after.scoring.value).toBe("pairs");
  });

  it("starts on Variety even when an older scoring choice is saved", () => {
    const settings = new Settings(storage({ "skate2die.scoring": '"pairs"' }));
    expect(settings.scoring.value).toBe("variety");
  });

  it("ignore stored values that make no sense", () => {
    const settings = new Settings(
      storage({ "skate2die.music": "{broken", "skate2die.music-volume": "900", "skate2die.scoring": '"dice"' }),
    );
    expect(settings.music.value).toBe(true);
    expect(settings.musicVolume.value).toBe(60);
    expect(settings.scoring.value).toBe("variety");
  });

  it("work without storage", () => {
    const settings = new Settings(null);
    settings.music.value = false;
    expect(settings.music.value).toBe(false);
  });

  it("tell listeners about a change", () => {
    const { music } = new Settings(storage());
    const heard: boolean[] = [];
    music.onChange(() => heard.push(music.value));
    music.value = false;
    expect(heard).toEqual([false]);
  });
});

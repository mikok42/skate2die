import type { Settings } from "../settings.ts";
import { ButtonItem, SliderItem, ToggleItem } from "./menu-item.ts";
import { MenuPage } from "./menu-page.ts";

export function optionsPage(settings: Settings, back: () => void): MenuPage {
  return new MenuPage("Options", [
    new ToggleItem("Music", settings.music),
    new SliderItem("Volume", settings.musicVolume),
    new ButtonItem("Back", back),
  ]);
}

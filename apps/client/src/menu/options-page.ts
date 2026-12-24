import type { ScoreModelId } from "@skate2die/sim";
import type { Settings } from "../settings.ts";
import { ButtonItem, ChoiceItem, type Choices, SliderItem, ToggleItem } from "./menu-item.ts";
import { MenuPage } from "./menu-page.ts";

const SCORING: Choices<ScoreModelId> = {
  variety: { name: "Variety", explanation: "Combo points times the number of different tricks." },
  chain: { name: "Chain", explanation: "Every next trick in a combo is worth 50% more." },
  pairs: { name: "Pairs", explanation: "Every two tricks in a combo add a bonus." },
};

export function optionsPage(settings: Settings, back: () => void): MenuPage {
  return new MenuPage("Options", [
    new ToggleItem("Music", settings.music),
    new SliderItem("Volume", settings.musicVolume),
    new ChoiceItem("Scoring", settings.scoring, SCORING),
    new ButtonItem("Back", back),
  ]);
}

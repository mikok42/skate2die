import { COURSES, type Level } from "@skate2die/sim";
import { Autopilot } from "./autopilot.ts";
import type { Menu } from "./menu/menu.ts";
import { ButtonItem } from "./menu/menu-item.ts";
import { MenuPage } from "./menu/menu-page.ts";
import { optionsPage } from "./menu/options-page.ts";
import type { RideScreen } from "./ride-screen.ts";
import type { Settings } from "./settings.ts";

type Scene = "menu" | "ride" | "pause";

/** Moves between the main menu, the ride and the pause. The styles follow the scene through `data-scene`. */
export class Game {
  readonly #screen: RideScreen;
  readonly #menu: Menu;
  readonly #settings: Settings;
  #level: Level = COURSES[0];
  #scene: Scene = "menu";

  constructor(screen: RideScreen, menu: Menu, settings: Settings) {
    this.#screen = screen;
    this.#menu = menu;
    this.#settings = settings;
  }

  /** `pauseButton` does for the mouse what Esc does for the keyboard. */
  bind(target: Window, pauseButton: HTMLElement): void {
    pauseButton.addEventListener("click", () => this.#pause());
    target.addEventListener("keydown", (event) => {
      if (event.code !== "Escape" || event.repeat) return;
      if (this.#scene === "ride") this.#pause();
      else if (!this.#menu.back() && this.#scene === "pause") this.#resume();
    });
  }

  showMainMenu(): void {
    this.#enter("menu");
    this.#level = COURSES[0];
    this.#screen.start(this.#level, new Autopilot(this.#level));
    this.#menu.open(
      new MenuPage("Skate2Die", [
        new ButtonItem("Play", () => this.#chooseCourse()),
        this.#optionsItem(),
        // The editor exists only on the dev server.
        ...(import.meta.env.DEV ? [new ButtonItem("Level editor", () => location.assign("/editor.html"))] : []),
      ]),
    );
  }

  #chooseCourse(): void {
    this.#menu.push(
      new MenuPage("Course", [
        ...COURSES.map((level) => new ButtonItem(level.data.name, () => this.#play(level))),
        new ButtonItem("Back", () => this.#menu.back()),
      ]),
    );
  }

  #play(level: Level): void {
    this.#level = level;
    this.#enter("ride");
    this.#menu.close();
    this.#screen.start(level);
  }

  #pause(): void {
    this.#enter("pause");
    this.#screen.pause();
    this.#menu.open(
      new MenuPage("Paused", [
        new ButtonItem("Resume", () => this.#resume()),
        new ButtonItem("Restart", () => this.#restart()),
        this.#optionsItem(),
        new ButtonItem("Main menu", () => this.showMainMenu()),
      ]),
    );
  }

  #resume(): void {
    this.#enter("ride");
    this.#menu.close();
    this.#screen.resume();
  }

  #restart(): void {
    this.#screen.restart();
    this.#resume();
  }

  #optionsItem(): ButtonItem {
    return new ButtonItem("Options", () => this.#menu.push(optionsPage(this.#settings, () => this.#menu.back())));
  }

  #enter(scene: Scene): void {
    this.#scene = scene;
    document.body.dataset.scene = scene;
  }
}

import { gameVersion, JoinError, type Refusal } from "@skate2die/netcode";
import type { Level } from "@skate2die/sim";
import { Autopilot } from "./autopilot.ts";
import type { Menu } from "./menu/menu.ts";
import { ButtonItem } from "./menu/menu-item.ts";
import { MenuPage } from "./menu/menu-page.ts";
import { optionsPage } from "./menu/options-page.ts";
import { joinCourse } from "./online/colyseus-connection.ts";
import { OnlineRide } from "./online/online-ride.ts";
import type { RideScreen } from "./ride-screen.ts";
import type { Settings } from "./settings.ts";

type Scene = "menu" | "ride" | "pause";

/** The server runs next to the game unless the page says otherwise. */
const SERVER_URL: string =
  import.meta.env.VITE_SERVER_URL ?? `${location.protocol === "https:" ? "https" : "http"}://${location.hostname}:2567`;

const REFUSALS: Record<Refusal, { title: string; note: string }> = {
  unreachable: {
    title: "No server",
    note: "The game server does not answer. Start the game and the server together with npm start, then try again.",
  },
  full: { title: "Room full", note: "Two riders are already on the course. Try again when one of them leaves." },
  otherVersion: {
    title: "Other version",
    note: "The server runs another version of the game. Reload the page, and restart the server if that does not help.",
  },
};

/** Moves between the main menu, the ride and the pause. The styles follow the scene through `data-scene`. */
export class Game {
  readonly #level: Level;
  readonly #screen: RideScreen;
  readonly #menu: Menu;
  readonly #settings: Settings;
  #scene: Scene = "menu";
  /** The shared ride under way, if any. */
  #online: OnlineRide | null = null;
  /** Grows with every attempt to join, so that an answer to an older attempt is ignored. */
  #attempt = 0;

  constructor(level: Level, screen: RideScreen, menu: Menu, settings: Settings) {
    this.#level = level;
    this.#screen = screen;
    this.#menu = menu;
    this.#settings = settings;
  }

  /** `pauseButton` does for the mouse what Esc does for the keyboard. */
  bind(target: Window, pauseButton: HTMLElement): void {
    pauseButton.addEventListener("click", () => this.#pause());
    target.addEventListener("pagehide", () => this.#screen.stop());
    target.addEventListener("keydown", (event) => {
      if (event.code !== "Escape" || event.repeat) return;
      if (this.#scene === "ride") this.#pause();
      else if (!this.#menu.back() && this.#scene === "pause") this.#resume();
    });
  }

  showMainMenu(): void {
    this.#attempt += 1;
    this.#online = null;
    this.#enter("menu");
    this.#screen.start(this.#level, new Autopilot(this.#level));
    this.#menu.open(
      new MenuPage("Skate2Die", [
        new ButtonItem("Play", () => this.#play()),
        new ButtonItem("Multiplayer", () => void this.#join()),
        this.#optionsItem(),
        // The editor exists only on the dev server.
        ...(import.meta.env.DEV ? [new ButtonItem("Level editor", () => location.assign("/editor.html"))] : []),
      ]),
    );
  }

  #play(): void {
    this.#enter("ride");
    this.#menu.close();
    this.#screen.start(this.#level);
  }

  async #join(): Promise<void> {
    const attempt = ++this.#attempt;
    this.#menu.open(new MenuPage("Multiplayer", [new ButtonItem("Cancel", () => this.showMainMenu())], "Connecting…"));
    const ride = new OnlineRide(this.#level);
    try {
      const connection = await joinCourse(SERVER_URL, gameVersion(this.#level), ride);
      if (attempt !== this.#attempt) return connection.leave();
      ride.connect(connection);
    } catch (error) {
      if (attempt !== this.#attempt) return;
      this.#showRefusal(error instanceof JoinError ? error.reason : "unreachable");
      return;
    }
    ride.whenLost = () => this.#showLost();
    this.#online = ride;
    this.#enter("ride");
    this.#menu.close();
    this.#screen.startOnline(ride);
  }

  #showRefusal(reason: Refusal): void {
    const { title, note } = REFUSALS[reason];
    this.#menu.open(
      new MenuPage(
        title,
        [new ButtonItem("Try again", () => void this.#join()), new ButtonItem("Back", () => this.showMainMenu())],
        note,
      ),
    );
  }

  #showLost(): void {
    if (!this.#online) return;
    this.#online = null;
    this.#screen.stop();
    this.#enter("menu");
    this.#menu.open(
      new MenuPage(
        "Connection lost",
        [new ButtonItem("Try again", () => void this.#join()), new ButtonItem("Main menu", () => this.showMainMenu())],
        "The connection to the server is gone. The ride went on without you.",
      ),
    );
  }

  #pause(): void {
    this.#enter("pause");
    this.#screen.pause();
    const last = this.#online
      ? new ButtonItem("Leave", () => this.showMainMenu())
      : new ButtonItem("Main menu", () => this.showMainMenu());
    this.#menu.open(
      new MenuPage(this.#online ? "Riding on" : "Paused", [
        new ButtonItem("Resume", () => this.#resume()),
        new ButtonItem("Restart", () => this.#restart()),
        this.#optionsItem(),
        last,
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

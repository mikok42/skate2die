import { Hud } from "../hud.ts";
import { Renderer } from "../render.ts";
import { RideScreen } from "../ride-screen.ts";
import { Settings, siteStorage } from "../settings.ts";
import type { Editor } from "./editor.ts";

/** Switches between editing the level and riding it, with the same screen the game uses. */
export class PlayMode {
  readonly #editor: Editor;
  readonly #screen: RideScreen;
  #isPlaying = false;

  private constructor(editor: Editor, screen: RideScreen) {
    this.#editor = editor;
    this.#screen = screen;
  }

  static async create(editor: Editor, canvas: HTMLCanvasElement, hud: HTMLElement): Promise<PlayMode> {
    const { scoring } = new Settings(siteStorage());
    return new PlayMode(editor, new RideScreen(await Renderer.create(canvas), new Hud(hud), scoring));
  }

  get isPlaying(): boolean {
    return this.#isPlaying;
  }

  toggle(): void {
    if (this.#isPlaying) this.stop();
    else this.#start();
  }

  stop(): void {
    this.#isPlaying = false;
    this.#screen.stop();
    document.body.classList.remove("playing");
  }

  #start(): void {
    this.#isPlaying = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    document.body.classList.add("playing");
    this.#screen.start(this.#editor.level);
  }
}

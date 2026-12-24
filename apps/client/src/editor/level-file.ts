import type { Editor } from "./editor.ts";
import type { LevelSummary } from "./endpoint.ts";
import { emptyLevel, idFromName } from "./level-edit.ts";
import type { LevelStore } from "./level-store.ts";

const URL_PARAM = "level";

/** Opens, creates and saves the level in the editor. The page address remembers the open file. */
export class LevelFile {
  readonly #editor: Editor;
  readonly #store: LevelStore;
  readonly #onOpen: () => void;
  #openId: string | null = null;
  #levels: LevelSummary[] = [];

  constructor(editor: Editor, store: LevelStore, onOpen: () => void) {
    this.#editor = editor;
    this.#store = store;
    this.#onOpen = onOpen;
  }

  /** Id of the file the level came from. Null for a level that was never saved. */
  get openId(): string | null {
    return this.#openId;
  }

  get levels(): readonly LevelSummary[] {
    return this.#levels;
  }

  /** Opens the level named in the page address, or else the given one. */
  async openInitial(fallback: string): Promise<void> {
    await this.#refreshList();
    await this.open(new URLSearchParams(location.search).get(URL_PARAM) ?? fallback);
  }

  async open(id: string): Promise<void> {
    if (!this.#mayDiscard()) return this.#editor.say("");
    await this.#report(async () => {
      const level = await this.#store.load(id);
      this.#setOpen(id);
      this.#editor.load(level, true);
      this.#onOpen();
    });
  }

  createNew(): void {
    if (!this.#mayDiscard()) return;
    this.#setOpen(null);
    this.#editor.load(emptyLevel(), false);
    this.#onOpen();
  }

  async save(): Promise<void> {
    this.#nameNewFile();
    const level = this.#editor.data;
    await this.#report(async () => {
      await this.#refreshList();
      const replaces = level.id !== this.#openId && this.#levels.some(({ id }) => id === level.id);
      if (replaces && !confirm(`${level.id}.json already exists. Replace it?`)) return;
      await this.#store.save(level);
      this.#setOpen(level.id);
      await this.#refreshList();
      this.#editor.markSaved(level);
      this.#editor.say(`Saved ${level.id}.json`);
    });
  }

  /** A new level takes its file name from its name, unless one was typed in. */
  #nameNewFile(): void {
    const { data } = this.#editor;
    if (this.#openId === null && data.id === emptyLevel().id) this.#editor.edit({ ...data, id: idFromName(data.name) });
  }

  #mayDiscard(): boolean {
    const hasWork = this.#editor.isDirty && this.#editor.canUndo;
    return !hasWork || confirm("Discard unsaved changes?");
  }

  #setOpen(id: string | null): void {
    this.#openId = id;
    history.replaceState(null, "", id ? `?${URL_PARAM}=${id}` : location.pathname);
  }

  async #refreshList(): Promise<void> {
    this.#levels = await this.#store.list();
  }

  async #report(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.#editor.say(error instanceof Error ? error.message : String(error));
    }
  }
}

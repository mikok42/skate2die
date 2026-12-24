import { h } from "../../dom.ts";
import type { Editor } from "../editor.ts";
import { GRID_SIZES } from "../grid.ts";
import type { LevelFile } from "../level-file.ts";
import type { PlayMode } from "../play-mode.ts";

const GRID_OFF = "off";

/** Level file, history, grid and play buttons. */
export class Toolbar {
  readonly #editor: Editor;
  readonly #file: LevelFile;
  readonly #levels = h("select", { ariaLabel: "Open level" });
  readonly #save = h("button", {}, "Save");
  readonly #undo = h("button", { title: "Undo" }, "Undo");
  readonly #redo = h("button", { title: "Redo" }, "Redo");
  readonly #grid = h("select", { ariaLabel: "Grid" });

  constructor(editor: Editor, file: LevelFile, play: PlayMode, root: HTMLElement) {
    this.#editor = editor;
    this.#file = file;

    this.#levels.onchange = () => void file.open(this.#levels.value);
    this.#save.onclick = () => void file.save();
    this.#undo.onclick = () => editor.undo();
    this.#redo.onclick = () => editor.redo();
    this.#grid.append(
      h("option", { value: GRID_OFF }, "Grid off"),
      ...GRID_SIZES.map((size) => h("option", { value: String(size) }, `Grid ${size} m`)),
    );
    this.#grid.onchange = () => {
      if (this.#grid.value === GRID_OFF) editor.toggleGrid();
      else editor.setGridSize(Number(this.#grid.value));
    };

    root.append(
      // Leaving with unsaved changes makes the browser ask first, see `beforeunload` in main.ts.
      h("button", { title: "Back to the main menu", onclick: () => location.assign("/") }, "← Menu"),
      h("span", { className: "gap" }),
      this.#levels,
      h("button", { onclick: () => file.createNew() }, "New"),
      this.#save,
      h("span", { className: "gap" }),
      this.#undo,
      this.#redo,
      this.#grid,
      h("span", { className: "spacer" }),
      h("button", { className: "primary", onclick: () => play.toggle() }, "▶ Play (P)"),
    );
    editor.onChange(() => this.#update());
    this.#update();
  }

  #update(): void {
    const { data, isDirty, canUndo, canRedo, grid } = this.#editor;
    const { levels, openId } = this.#file;
    const options = levels.map(({ id, name }) => h("option", { value: id }, openId === id ? data.name : name));
    if (openId === null) options.unshift(h("option", { value: "" }, `${data.name} (new)`));
    this.#levels.replaceChildren(...options);
    this.#levels.value = openId ?? "";

    this.#save.textContent = isDirty ? "Save •" : "Save";
    this.#undo.disabled = !canUndo;
    this.#redo.disabled = !canRedo;
    this.#grid.value = grid.enabled ? String(grid.size) : GRID_OFF;
  }
}

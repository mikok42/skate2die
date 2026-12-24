import { ELEMENTS } from "@skate2die/sim";
import { h } from "../../dom.ts";
import type { Editor } from "../editor.ts";
import { PlaceTool } from "../tools/place-tool.ts";
import { SelectTool } from "../tools/select-tool.ts";
import { TerrainTool } from "../tools/terrain-tool.ts";
import type { Tool } from "../tools/tool.ts";
import { thumbnail } from "./thumbnail.ts";

/** Tools and element types to place. Every registered element shows up by itself. */
export class Palette {
  readonly #editor: Editor;
  readonly #buttons = new Map<string, HTMLButtonElement>();

  constructor(editor: Editor, root: HTMLElement) {
    this.#editor = editor;
    root.append(
      h("h2", {}, "Tools"),
      this.#button("select", "Select", "V", () => new SelectTool(editor)),
      this.#button("terrain", "Ground", "T", () => new TerrainTool(editor)),
      h("h2", {}, "Elements"),
      ...ELEMENTS.all.map(({ type, label }) =>
        this.#button(PlaceTool.idFor(type), label, thumbnail(type), () => new PlaceTool(editor, type)),
      ),
    );
    editor.onChange(() => this.#update());
    this.#update();
  }

  #button(id: string, label: string, badge: string | Node, createTool: () => Tool): HTMLButtonElement {
    const icon = h("span", { className: "badge" }, badge);
    const button = h("button", { onclick: () => this.#editor.use(createTool()) }, icon, label);
    this.#buttons.set(id, button);
    return button;
  }

  #update(): void {
    for (const [id, button] of this.#buttons) button.ariaPressed = String(id === this.#editor.tool.id);
  }
}

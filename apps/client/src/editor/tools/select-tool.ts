import type { Editor } from "../editor.ts";
import { pickItem } from "../items/pick.ts";
import { ItemDrag } from "./item-drag.ts";
import type { Pointer, Tool } from "./tool.ts";

export class SelectTool implements Tool {
  readonly id = "select";
  readonly hint = "Click to select, drag to move. Drag empty space to pan. Alt ignores the grid.";
  readonly #editor: Editor;
  #drag: ItemDrag | null = null;

  constructor(editor: Editor) {
    this.#editor = editor;
  }

  press(pointer: Pointer): boolean {
    const item = pickItem(this.#editor.level, pointer.at, pointer.reach);
    this.#editor.select(item);
    this.#drag = item && new ItemDrag(this.#editor, item, pointer);
    return item !== null;
  }

  drag(pointer: Pointer): void {
    this.#drag?.move(pointer);
  }

  release(): void {
    this.#drag?.end();
    this.#drag = null;
  }

  cancel(): boolean {
    this.release();
    return false;
  }
}

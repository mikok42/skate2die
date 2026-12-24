import type { Point } from "@skate2die/content";
import { ELEMENTS } from "@skate2die/sim";
import type { Editor } from "../editor.ts";
import { ElementItem, snapToGround } from "../items/element-item.ts";
import { addElement, newElement } from "../level-edit.ts";
import { SelectTool } from "./select-tool.ts";
import type { Pointer, Preview, Tool } from "./tool.ts";

/** Puts new elements of one type into the level. */
export class PlaceTool implements Tool {
  readonly id: string;
  readonly hint: string;
  readonly #editor: Editor;
  readonly #type: string;

  constructor(editor: Editor, type: string) {
    this.#editor = editor;
    this.#type = type;
    this.id = PlaceTool.idFor(type);
    this.hint = `Click to place: ${ELEMENTS.get(type).label}. Shift places more. Esc stops.`;
  }

  static idFor(type: string): string {
    return `place:${type}`;
  }

  press(pointer: Pointer): boolean {
    const element = newElement(this.#editor.data, this.#type, this.#spot(pointer));
    if (this.#editor.edit(addElement(this.#editor.data, element))) {
      this.#editor.select(new ElementItem(element.id));
      if (!pointer.repeat) this.#editor.use(new SelectTool(this.#editor));
    }
    return true;
  }

  drag(): void {}

  release(): void {}

  cancel(): boolean {
    return false;
  }

  preview(preview: Preview, pointer: Pointer): void {
    preview.element(this.#type, this.#spot(pointer));
  }

  #spot({ at, free }: Pointer): Point {
    return free ? at : snapToGround(this.#editor.data, at, this.#editor.grid);
  }
}

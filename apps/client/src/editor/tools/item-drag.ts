import type { Point } from "@skate2die/content";
import type { Editor } from "../editor.ts";
import type { Item } from "../items/item.ts";
import type { Pointer } from "./tool.ts";

/** Moves one item along with the pointer, as a single undo step. */
export class ItemDrag {
  readonly #editor: Editor;
  readonly #item: Item;
  readonly #grip: Point;

  constructor(editor: Editor, item: Item, { at }: Pointer) {
    this.#editor = editor;
    this.#item = item;
    const { x, y } = item.position(editor.data);
    this.#grip = { x: x - at.x, y: y - at.y };
  }

  move({ at, free }: Pointer): void {
    this.#editor.move(this.#item, { x: at.x + this.#grip.x, y: at.y + this.#grip.y }, free);
  }

  end(): void {
    this.#editor.endGesture();
  }
}

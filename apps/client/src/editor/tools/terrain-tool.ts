import type { Point } from "@skate2die/content";
import type { Editor } from "../editor.ts";
import { pickPoint } from "../items/pick.ts";
import { PointItem } from "../items/point-item.ts";
import { withTerrain } from "../level-edit.ts";
import { addSection, extendSection, findSegment, insertPoint, type PointRef, type Terrain } from "../terrain-edit.ts";
import { ItemDrag } from "./item-drag.ts";
import type { Pointer, Preview, Tool } from "./tool.ts";

/**
 * Draws the ground. Clicks in empty space continue the line from the selected end, or start a new section.
 * A press on the ground line adds a point there and drags it.
 */
export class TerrainTool implements Tool {
  readonly id = "terrain";
  readonly hint = "Click to draw ground from the selected end. Click the line to add a point. Esc ends the line, the next click starts a new section.";
  readonly #editor: Editor;
  #drag: ItemDrag | null = null;
  /** First point of a section that has no second point yet. */
  #start: Point | null = null;

  constructor(editor: Editor) {
    this.#editor = editor;
  }

  press(pointer: Pointer): boolean {
    const point = this.#start ? null : (pickPoint(this.#editor.level, pointer.at, pointer.reach) ?? this.#splitLine(pointer));
    if (point) this.#grab(point, pointer);
    else this.#draw(this.#spot(pointer));
    return true;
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
    const wasDrawing = this.#start !== null;
    this.#start = null;
    return wasDrawing;
  }

  preview(preview: Preview, pointer: Pointer): void {
    if (this.#drag) return;
    const to = this.#spot(pointer);
    const from = this.#start ?? this.#openEnd(to);
    if (from) preview.line(from, to);
    preview.dot(to);
  }

  #grab(point: PointItem, pointer: Pointer): void {
    this.#editor.select(point);
    this.#drag = new ItemDrag(this.#editor, point, pointer);
  }

  #splitLine({ at, reach }: Pointer): PointItem | null {
    const { data } = this.#editor;
    const place = findSegment(data.terrain, at, reach);
    if (!place) return null;
    const point = new PointItem(place);
    const added = this.#editor.edit(withTerrain(data, insertPoint(data.terrain, place, at)), `move:${point.key}`);
    return added ? point : null;
  }

  #draw(to: Point): void {
    const { terrain } = this.#editor.data;
    const selected = this.#editor.selection;
    if (this.#start) {
      this.#commit(addSection(terrain, this.#start, to));
      return;
    }
    const extended = selected instanceof PointItem ? extendSection(terrain, selected.ref, to) : null;
    if (extended) {
      this.#commit(extended);
      return;
    }
    this.#editor.select(null);
    this.#start = to;
  }

  #commit(drawn: { terrain: Terrain; end: PointRef } | null): void {
    if (!drawn) {
      this.#editor.say("Ground sections cannot overlap");
      return;
    }
    this.#start = null;
    if (this.#editor.edit(withTerrain(this.#editor.data, drawn.terrain))) this.#editor.select(new PointItem(drawn.end));
  }

  #openEnd(to: Point): Point | null {
    const { data, selection } = this.#editor;
    if (!(selection instanceof PointItem) || !extendSection(data.terrain, selection.ref, to)) return null;
    return selection.position(data);
  }

  #spot({ at, free }: Pointer): Point {
    return free ? at : this.#editor.grid.snapPoint(at);
  }
}

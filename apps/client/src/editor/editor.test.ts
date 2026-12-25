import { ELEMENTS } from "@skate2die/sim";
import { describe, expect, it } from "vitest";
import { Editor } from "./editor.ts";
import { ElementItem } from "./items/element-item.ts";
import { PointItem } from "./items/point-item.ts";
import { idFromName } from "./level-edit.ts";
import { PlaceTool } from "./tools/place-tool.ts";
import { TerrainTool } from "./tools/terrain-tool.ts";
import type { Pointer } from "./tools/tool.ts";

function pointer(x: number, y: number, options: Partial<Pointer> = {}): Pointer {
  return { at: { x, y }, reach: 0.25, free: false, repeat: false, ...options };
}

function place(editor: Editor, type: string, x: number, y: number): void {
  editor.use(new PlaceTool(editor, type));
  editor.tool.press(pointer(x, y));
}

describe("editor", () => {
  it.each(ELEMENTS.all.map(({ type }) => type))("places a %s with its default properties", (type) => {
    const editor = new Editor();
    place(editor, type, 10.1, 2.3);
    const [element] = editor.data.elements;
    expect(element).toMatchObject({ id: `${type}-1`, type, x: 10, y: 2 });
    expect(Object.keys(element!.props)).toEqual(Object.keys(ELEMENTS.get(type).fields));
    expect(editor.tool.id).toBe("select");
  });

  it("drags an element as one undo step", () => {
    const editor = new Editor();
    place(editor, "crate", 10, 2);
    editor.tool.press(pointer(10.2, 2.5));
    for (const x of [11, 12, 13.2]) editor.tool.drag(pointer(x, 2.5));
    editor.tool.release();
    expect(editor.data.elements[0]).toMatchObject({ x: 13, y: 2 });
    editor.undo();
    expect(editor.data.elements[0]).toMatchObject({ x: 10, y: 2 });
    editor.undo();
    expect(editor.data.elements).toEqual([]);
    editor.redo();
    expect(editor.data.elements).toHaveLength(1);
  });

  it("duplicates and deletes the selection", () => {
    const editor = new Editor();
    place(editor, "cone", 10, 2);
    editor.duplicateSelection();
    expect(editor.data.elements.map(({ id, x }) => [id, x])).toEqual([["cone-1", 10], ["cone-2", 13]]);
    expect(editor.selection).toEqual(new ElementItem("cone-2"));
    editor.removeSelection();
    expect(editor.data.elements.map(({ id }) => id)).toEqual(["cone-1"]);
    expect(editor.selection).toBeNull();
  });

  it("refuses a change that would break the level, and says why", () => {
    const editor = new Editor();
    const before = editor.data;
    expect(editor.edit({ ...before, name: "" })).toBe(false);
    expect(editor.data).toBe(before);
    expect(editor.message).toContain("name");
    editor.select(new PointItem({ section: 0, index: 0 }));
    editor.removeSelection();
    expect(editor.data).toBe(before);
  });

  it("keeps elements on the ground when it moves", () => {
    const editor = new Editor();
    place(editor, "crate", 20, 2);
    place(editor, "crate", 20, 8);
    editor.move(new PointItem({ section: 0, index: 1 }), { x: 40, y: 6 }, false);
    expect(editor.data.elements.map(({ y }) => y)).toEqual([4, 8]);
  });

  it("draws a new section and goes on from its end", () => {
    const editor = new Editor();
    editor.use(new TerrainTool(editor));
    for (const [x, y] of [[45, 3], [50, 3], [55, 5]] as const) {
      editor.tool.press(pointer(x, y));
      editor.tool.release();
    }
    expect(editor.data.terrain[1]!.points).toEqual([{ x: 45, y: 3 }, { x: 50, y: 3 }, { x: 55, y: 5 }]);
    expect(editor.data.terrain[1]!.colour).toBe(editor.data.terrain[0]!.colour);
  });

  it("keeps existing ground colours when a section is drawn on the left, and undo restores them", () => {
    const editor = new Editor();
    const before = editor.data.terrain.map((section) => section.colour);
    editor.use(new TerrainTool(editor));
    editor.tool.press(pointer(-8, 2));
    editor.tool.release();
    editor.tool.press(pointer(0, 2));
    editor.tool.release();
    expect(editor.data.terrain).toHaveLength(2);
    expect(editor.data.terrain[0]!.colour).toBe(before[0]);
    expect(editor.data.terrain[1]!.colour).toBe(before[0]);
    editor.undo();
    expect(editor.data.terrain.map((section) => section.colour)).toEqual(before);
    editor.redo();
    expect(editor.data.terrain[1]!.colour).toBe(before[0]);
  });

  it("knows whether the level differs from its file", () => {
    const editor = new Editor();
    editor.load(editor.data, true);
    expect(editor.isDirty).toBe(false);
    editor.edit({ ...editor.data, name: "Other" });
    expect(editor.isDirty).toBe(true);
    editor.undo();
    expect(editor.isDirty).toBe(false);
  });

  it("makes file names from level names", () => {
    expect(idFromName("  Górka Łukasza #2 ")).toBe("gorka-lukasza-2");
    expect(idFromName("???")).toBe("level");
  });
});

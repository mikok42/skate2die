import type { Point } from "@skate2die/content";
import { Level, type LevelData, LevelError, parseLevel } from "@skate2die/sim";
import { Grid, tidy } from "./grid.ts";
import { History } from "./history.ts";
import type { Item } from "./items/item.ts";
import { emptyLevel } from "./level-edit.ts";
import { SelectTool } from "./tools/select-tool.ts";
import type { Tool } from "./tools/tool.ts";

/**
 * The state of the editor: the level with its history, the selection and the active tool.
 * The level is always valid, because `edit` refuses anything the game could not load.
 */
export class Editor {
  readonly grid = new Grid();
  #history = new History<LevelData>(emptyLevel());
  #level = new Level(this.#history.present);
  #saved: LevelData | null = null;
  #selection: Item | null = null;
  #tool: Tool = new SelectTool(this);
  #message = "";
  readonly #listeners: (() => void)[] = [];

  onChange(listener: () => void): void {
    this.#listeners.push(listener);
  }

  get data(): LevelData {
    return this.#history.present;
  }

  get level(): Level {
    return this.#level;
  }

  get selection(): Item | null {
    return this.#selection;
  }

  get tool(): Tool {
    return this.#tool;
  }

  get message(): string {
    return this.#message;
  }

  get isDirty(): boolean {
    return this.data !== this.#saved;
  }

  get canUndo(): boolean {
    return this.#history.canUndo;
  }

  get canRedo(): boolean {
    return this.#history.canRedo;
  }

  /** Replaces the whole level and forgets the history. `saved` tells whether it matches its file. */
  load(data: LevelData, saved: boolean): void {
    this.#history = new History(data);
    this.#saved = saved ? data : null;
    this.#selection = null;
    this.#tool = new SelectTool(this);
    this.#refresh();
  }

  markSaved(data: LevelData): void {
    this.#saved = data;
    this.#refresh();
  }

  /** Returns false and explains why when the change would make the level invalid. */
  edit(next: LevelData, mergeKey?: string): boolean {
    try {
      this.#history.push(parseLevel(next), mergeKey);
    } catch (error) {
      if (!(error instanceof LevelError)) throw error;
      this.say(error.issues[0]!);
      return false;
    }
    this.#refresh();
    return true;
  }

  /** The next change starts its own undo step. */
  endGesture(): void {
    this.#history.seal();
  }

  undo(): void {
    this.#history.undo();
    this.#refresh();
  }

  redo(): void {
    this.#history.redo();
    this.#refresh();
  }

  select(item: Item | null): void {
    this.#selection = item;
    this.#notify();
  }

  use(tool: Tool): void {
    this.#tool.cancel();
    this.#tool = tool;
    this.#notify();
  }

  toggleGrid(): void {
    this.grid.enabled = !this.grid.enabled;
    this.#notify();
  }

  setGridSize(size: number): void {
    this.grid.size = size;
    this.grid.enabled = true;
    this.#notify();
  }

  /** Moves an item near `to`. `free` ignores the grid and the ground. */
  move(item: Item, to: Point, free: boolean): void {
    const target = free ? { x: tidy(to.x), y: tidy(to.y) } : item.snap(this.data, to, this.grid);
    this.edit(item.moveTo(this.data, target), `move:${item.key}`);
  }

  nudgeSelection(dx: number, dy: number): void {
    const item = this.#selection;
    if (!item) return;
    const step = this.grid.enabled ? this.grid.size : 0.05;
    const { x, y } = item.position(this.data);
    this.edit(item.moveTo(this.data, { x: tidy(x + dx * step), y: tidy(y + dy * step) }), `nudge:${item.key}`);
  }

  removeSelection(): void {
    const item = this.#selection;
    if (item?.remove && this.edit(item.remove(this.data))) this.select(null);
  }

  duplicateSelection(): void {
    const duplicated = this.#selection?.duplicate?.(this.data);
    if (duplicated && this.edit(duplicated.level)) this.select(duplicated.copy);
  }

  say(message: string): void {
    this.#message = message;
    this.#notify();
  }

  #refresh(): void {
    this.#message = "";
    this.#level = new Level(this.data);
    if (this.#selection && !this.#selection.exists(this.data)) this.#selection = null;
    this.#notify();
  }

  #notify(): void {
    for (const listener of this.#listeners) listener();
  }
}

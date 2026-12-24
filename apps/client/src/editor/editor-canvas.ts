import type { Point } from "@skate2die/content";
import { type Level, trackBounds } from "@skate2die/sim";
import { Application } from "pixi.js";
import { LevelView } from "../level-view.ts";
import { PIXELS_PER_METRE } from "../pixi-brush.ts";
import { Camera } from "./camera.ts";
import type { Editor } from "./editor.ts";
import { tidy } from "./grid.ts";
import { SpawnItem } from "./items/spawn-item.ts";
import { Overlay } from "./overlay.ts";
import type { Pointer } from "./tools/tool.ts";

const REACH_PIXELS = 10;
const DRAG_PIXELS = 3;
const LEFT = 0;

type Press = { start: Point; last: Point; pans: boolean; dragging: boolean };

/** The drawing area: shows the level and turns mouse and trackpad into tool calls, panning and zooming. */
export class EditorCanvas {
  readonly camera = new Camera();
  readonly #editor: Editor;
  readonly #app: Application;
  readonly #overlay = new Overlay(this.camera);
  #view: LevelView | null = null;
  #shown: Level | null = null;
  #press: Press | null = null;
  #hover: PointerEvent | null = null;
  #stale = true;

  private constructor(editor: Editor, app: Application) {
    this.#editor = editor;
    this.#app = app;
  }

  static async create(editor: Editor, host: HTMLElement): Promise<EditorCanvas> {
    const app = new Application();
    await app.init({
      resizeTo: host,
      background: "#7ec8f0",
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });
    host.append(app.canvas);
    const canvas = new EditorCanvas(editor, app);
    canvas.#start();
    return canvas;
  }

  /** Position of the pointer in the level, if it is over the canvas. */
  get pointerAt(): Point | null {
    return this.#hover && this.#pointer(this.#hover).at;
  }

  /** Shows the first part of the level, close enough to work on. */
  showStart(): void {
    const { spawnX } = this.#editor.level;
    const { y } = new SpawnItem().position(this.#editor.data);
    this.camera.fit({ left: spawnX - 6, right: spawnX + 40, bottom: y - 6, top: y + 10 });
    this.invalidate();
  }

  /** Shows the whole level. */
  fit(): void {
    const { minX, maxX, minY, maxY } = trackBounds(this.#editor.level);
    this.camera.fit({ left: minX - 1, right: maxX + 1, bottom: minY - 3, top: maxY + 6 });
    this.invalidate();
  }

  zoomBy(factor: number): void {
    this.camera.zoomBy(factor);
    this.invalidate();
  }

  invalidate(): void {
    this.#stale = true;
  }

  #start(): void {
    this.#app.stage.addChild(this.#overlay.container);
    this.#editor.onChange(() => this.invalidate());
    this.#resize();
    this.#app.renderer.on("resize", () => this.#resize());
    this.#app.ticker.add(() => this.#render());

    const { canvas } = this.#app;
    canvas.addEventListener("pointerdown", (event) => this.#down(event));
    canvas.addEventListener("pointermove", (event) => this.#move(event));
    canvas.addEventListener("pointerup", () => this.#up());
    canvas.addEventListener("pointercancel", () => this.#up());
    canvas.addEventListener("pointerleave", () => this.#leave());
    canvas.addEventListener("wheel", (event) => this.#wheel(event), { passive: false });
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  #resize(): void {
    this.camera.resize(this.#app.screen.width, this.#app.screen.height);
    this.invalidate();
  }

  #render(): void {
    if (!this.#stale) return;
    this.#stale = false;

    const { level, selection, grid, tool } = this.#editor;
    const container = this.#show(level).container;
    const origin = this.camera.toScreen({ x: 0, y: 0 });
    container.position.set(origin.x, origin.y);
    container.scale.set(this.camera.zoom / PIXELS_PER_METRE);

    this.#overlay.draw(level, selection, grid);
    if (this.#hover) tool.preview?.(this.#overlay, this.#pointer(this.#hover));
  }

  #show(level: Level): LevelView {
    if (this.#view && this.#shown === level) return this.#view;
    this.#view?.destroy();
    this.#view = new LevelView(level);
    this.#shown = level;
    this.#app.stage.addChildAt(this.#view.container, 0);
    return this.#view;
  }

  #down(event: PointerEvent): void {
    this.#app.canvas.setPointerCapture(event.pointerId);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const at = screenPoint(event);
    const isUsed = event.button === LEFT && this.#editor.tool.press(this.#pointer(event));
    this.#press = { start: at, last: at, pans: !isUsed, dragging: false };
    this.invalidate();
  }

  #move(event: PointerEvent): void {
    this.#hover = event;
    this.invalidate();
    const press = this.#press;
    if (!press) return;

    const at = screenPoint(event);
    press.dragging ||= Math.hypot(at.x - press.start.x, at.y - press.start.y) >= DRAG_PIXELS;
    if (!press.dragging) return;
    if (press.pans) this.camera.panBy(at.x - press.last.x, at.y - press.last.y);
    else this.#editor.tool.drag(this.#pointer(event));
    press.last = at;
  }

  #up(): void {
    if (!this.#press) return;
    if (!this.#press.pans) this.#editor.tool.release();
    this.#press = null;
    this.invalidate();
  }

  #leave(): void {
    this.#hover = null;
    this.invalidate();
  }

  /** Two fingers pan. A pinch, which arrives as ctrl and wheel, or Cmd with the wheel zooms. */
  #wheel(event: WheelEvent): void {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) this.camera.zoomAt(screenPoint(event), Math.exp(-event.deltaY * 0.01));
    else this.camera.panBy(-event.deltaX, -event.deltaY);
    this.invalidate();
  }

  #pointer(event: PointerEvent): Pointer {
    const { x, y } = this.camera.toWorld(screenPoint(event));
    return {
      at: { x: tidy(x), y: tidy(y) },
      reach: REACH_PIXELS / this.camera.zoom,
      free: event.altKey,
      repeat: event.shiftKey,
    };
  }
}

function screenPoint(event: MouseEvent): Point {
  return { x: event.offsetX, y: event.offsetY };
}

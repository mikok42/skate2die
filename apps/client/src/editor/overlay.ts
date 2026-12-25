import type { Point } from "@skate2die/content";
import { ELEMENTS, defaultsOf, type Level } from "@skate2die/sim";
import { Container, Graphics } from "pixi.js";
import { PIXELS_PER_METRE, PixiBrush } from "../pixi-brush.ts";
import type { Camera } from "./camera.ts";
import type { Grid } from "./grid.ts";
import { ElementItem } from "./items/element-item.ts";
import type { Item } from "./items/item.ts";
import { SPAWN_MARKER_HEIGHT } from "./items/pick.ts";
import { PointItem } from "./items/point-item.ts";
import { SpawnItem } from "./items/spawn-item.ts";
import type { Preview } from "./tools/tool.ts";

const ACCENT = 0x2447ff;
const INK = 0x14161b;
const MIN_GRID_PIXELS = 12;

/** Everything drawn over the level that is not part of it: grid, handles, selection and tool preview. */
export class Overlay implements Preview {
  readonly container = new Container();
  readonly #camera: Camera;
  readonly #graphics = new Graphics();
  readonly #ghost = new Graphics();

  constructor(camera: Camera) {
    this.#camera = camera;
    this.#ghost.alpha = 0.6;
    this.container.addChild(this.#graphics, this.#ghost);
  }

  draw(level: Level, selection: Item | null, grid: Grid): void {
    this.#graphics.clear();
    this.#ghost.clear();
    if (grid.enabled) this.#drawGrid(grid.size);
    this.#drawTriggers(level);
    this.#drawPoints(level, selection);
    this.#drawSpawn(level, selection instanceof SpawnItem);
    if (selection instanceof ElementItem) this.#outline(level, selection.id, ACCENT, 3);
  }

  dot(at: Point): void {
    const { x, y } = this.#camera.toScreen(at);
    this.#graphics.circle(x, y, 5).fill({ color: ACCENT, alpha: 0.8 });
  }

  line(from: Point, to: Point): void {
    const a = this.#camera.toScreen(from);
    const b = this.#camera.toScreen(to);
    this.#graphics.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 3, color: ACCENT, alpha: 0.7 });
  }

  element(type: string, at: Point): void {
    const element = ELEMENTS.create(type, defaultsOf(ELEMENTS.get(type).fields));
    const { x, y } = this.#camera.toScreen(at);
    this.#ghost.position.set(x, y);
    this.#ghost.scale.set(this.#camera.zoom / PIXELS_PER_METRE);
    const brush = new PixiBrush(this.#ghost);
    element.paintBase(brush);
    element.paint(brush, element.initialState());
  }

  #drawGrid(size: number): void {
    const { left, right, bottom, top } = this.#camera.bounds;
    let step = size;
    while (step * this.#camera.zoom < MIN_GRID_PIXELS) step *= 2;
    const topLeft = this.#camera.toScreen({ x: left, y: top });
    const bottomRight = this.#camera.toScreen({ x: right, y: bottom });
    for (let x = Math.ceil(left / step) * step; x <= right; x += step) {
      const at = this.#camera.toScreen({ x, y: 0 }).x;
      this.#graphics.moveTo(at, topLeft.y).lineTo(at, bottomRight.y);
    }
    for (let y = Math.ceil(bottom / step) * step; y <= top; y += step) {
      const at = this.#camera.toScreen({ x: 0, y }).y;
      this.#graphics.moveTo(topLeft.x, at).lineTo(bottomRight.x, at);
    }
    this.#graphics.stroke({ width: 1, color: INK, alpha: 0.12 });
  }

  /** Triggers can be larger than their picture, so their zone is always visible. */
  #drawTriggers(level: Level): void {
    for (const { id, type } of level.elements) {
      if (ELEMENTS.get(type).body === "trigger") this.#outline(level, id, 0xffffff, 1);
    }
  }

  #drawPoints(level: Level, selection: Item | null): void {
    const selected = selection instanceof PointItem ? selection.key : null;
    level.data.terrain.forEach((item, section) => {
      item.points.forEach((point, index) => {
        const { x, y } = this.#camera.toScreen(point);
        const isSelected = selected === new PointItem({ section, index }).key;
        this.#graphics.circle(x, y, isSelected ? 7 : 4.5);
        this.#graphics.fill({ color: isSelected ? ACCENT : 0xffffff }).stroke({ width: 2, color: INK });
      });
    });
  }

  #drawSpawn(level: Level, isSelected: boolean): void {
    const ground = new SpawnItem().position(level.data);
    const foot = this.#camera.toScreen(ground);
    const head = this.#camera.toScreen({ x: ground.x, y: ground.y + SPAWN_MARKER_HEIGHT });
    this.#graphics.moveTo(foot.x, foot.y).lineTo(head.x, head.y).stroke({ width: 2, color: INK });
    this.#graphics.circle(head.x, head.y, 9);
    this.#graphics.fill({ color: isSelected ? ACCENT : 0x7dffb0 }).stroke({ width: 2, color: INK });
    this.#graphics.poly([head.x - 3, head.y - 5, head.x + 5, head.y, head.x - 3, head.y + 5]).fill({ color: INK });
  }

  #reach(origin: Point, radius: number, color: number, width: number): void {
    const { x, y } = this.#camera.toScreen(origin);
    const size = radius * this.#camera.zoom;
    this.#graphics.moveTo(x + size, y).arc(x, y, size, 0, Math.PI).closePath();
    this.#graphics.fill({ color, alpha: 0.08 }).stroke({ width, color, alpha: 0.5 });
  }

  #outline(level: Level, id: string, color: number, width: number): void {
    const { element, frame } = level.elements.find((placed) => placed.id === id)!;
    const { left, right, bottom, top } = element.shape.bounds;
    const corners = [
      { x: left, y: bottom },
      { x: right, y: bottom },
      { x: right, y: top },
      { x: left, y: top },
    ];
    const outline = corners.flatMap((corner) => {
      const { x, y } = this.#camera.toScreen(frame.toWorld(corner));
      return [x, y];
    });
    this.#graphics.poly(outline).fill({ color, alpha: 0.08 }).stroke({ width, color, alpha: 0.9 });
    if (element.shape.radius) this.#reach(frame, element.shape.radius, color, width);
  }
}

import { Application, Container, Graphics } from "pixi.js";
import { type Level, lerp, type World } from "@skate2die/sim";
import { LevelView } from "./level-view.ts";
import { PIXELS_PER_METRE as SCALE } from "./pixi-brush.ts";
import type { RideView } from "./ride.ts";
import { RiderSprite } from "./rider-sprite.ts";

export class Renderer {
  readonly app: Application;
  private sky = new Graphics();
  private worldLayer = new Container();
  private levelView: LevelView | null = null;
  private own = new RiderSprite(0, true);
  private ownSeat = 0;
  private others = new Map<number, RiderSprite>();
  private camX = 3;
  private camY = 5;
  private level: Level | null = null;
  private lastDraw = 0;

  private constructor(app: Application) {
    this.app = app;
  }

  static async create(canvas: HTMLCanvasElement): Promise<Renderer> {
    const app = new Application();
    await app.init({
      canvas,
      resizeTo: window,
      background: "#7ec8f0",
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });
    const renderer = new Renderer(app);
    renderer.worldLayer.addChild(renderer.own.container);
    app.stage.addChild(renderer.sky);
    app.stage.addChild(renderer.worldLayer);
    renderer.drawSky();
    return renderer;
  }

  showLevel(level: Level): void {
    this.levelView?.destroy();
    this.level = level;
    this.levelView = new LevelView(level);
    this.worldLayer.addChildAt(this.levelView.container, 0);
    this.camX = level.spawnX;
    this.own.reset();
    for (const sprite of this.others.values()) sprite.destroy();
    this.others.clear();
  }

  private drawSky(): void {
    const g = this.sky;
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    g.clear();
    g.rect(0, 0, w, h);
    g.fill({ color: 0x7ec8f0 });
    g.rect(0, h * 0.55, w, h * 0.45);
    g.fill({ color: 0xf3c98b });
    g.circle(w * 0.82, h * 0.16, 46);
    g.fill({ color: 0xffe08a });
    g.circle(w * 0.18, h * 0.14, 22);
    g.fill({ color: 0xffffff, alpha: 0.85 });
    g.circle(w * 0.22, h * 0.15, 16);
    g.fill({ color: 0xffffff, alpha: 0.85 });
    g.circle(w * 0.48, h * 0.1, 18);
    g.fill({ color: 0xffffff, alpha: 0.7 });
  }

  draw({ rider: view, elements, ropeHeld, others, you }: RideView, world: World): void {
    this.levelView?.update(elements);
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    this.drawSky();
    this.camX = lerp(this.camX, view.x, 0.12);
    this.camY = lerp(this.camY, view.y, 0.08);
    this.worldLayer.x = w * 0.35 - this.camX * SCALE;
    this.worldLayer.y = h * 0.62 + this.camY * SCALE;

    const now = performance.now();
    const dt = this.lastDraw === 0 ? 1 / 60 : Math.min(0.05, (now - this.lastDraw) / 1000);
    this.lastDraw = now;

    for (const [seat, sprite] of this.others) {
      if (others.some((other) => other.seat === seat)) continue;
      sprite.destroy();
      this.others.delete(seat);
    }
    for (const other of others) {
      let sprite = this.others.get(other.seat);
      if (!sprite) {
        sprite = new RiderSprite(other.seat, false);
        this.others.set(other.seat, sprite);
        // The player's own rider stays in front.
        this.worldLayer.addChildAt(sprite.container, this.worldLayer.getChildIndex(this.own.container));
      }
      sprite.draw(other.view, other.crashed, this.level, dt, other.tag, other.trick);
    }
    if (you && you.seat !== this.ownSeat) {
      const at = this.worldLayer.getChildIndex(this.own.container);
      this.own.destroy();
      this.own = new RiderSprite(you.seat, true);
      this.ownSeat = you.seat;
      this.worldLayer.addChildAt(this.own.container, at);
    }
    this.own.draw(view, world.crashTicks > 0, this.level, dt, you?.tag ?? null, null, ropeHeld);
  }
}

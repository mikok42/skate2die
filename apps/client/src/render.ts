import { Application, Container, Graphics } from "pixi.js";
import { LAND_SQUASH_TICKS, OLLIE_POP_TICKS, RIDE_HEIGHT } from "@skate2die/content";
import { type Level, lerp, sampleGround, type World } from "@skate2die/sim";
import { BoardLean, screenLean } from "./board-lean.ts";
import { LevelView } from "./level-view.ts";
import { PIXELS_PER_METRE as SCALE } from "./pixi-brush.ts";
import type { RideView } from "./ride.ts";
import { RopeView } from "./rope-view.ts";

/** The raised hand on the rope, in the rider's own pixels. */
const HAND = { x: 5, y: -34 };

export class Renderer {
  readonly app: Application;
  private sky = new Graphics();
  private worldLayer = new Container();
  private levelView: LevelView | null = null;
  private rider = new Container();
  private boardGfx = new Graphics();
  private bodyGfx = new Graphics();
  private camX = 3;
  private camY = 5;
  private level: Level | null = null;
  private lean = new BoardLean();
  private ropeView = new RopeView();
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
    renderer.rider.addChild(renderer.boardGfx);
    renderer.rider.addChild(renderer.bodyGfx);
    renderer.worldLayer.addChild(renderer.ropeView.graphics, renderer.rider);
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
    this.lean.reset();
    this.ropeView.reset();
    this.drawSky();
  }

  private drawSky(): void {
    const g = this.sky;
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    g.clear();
    if (this.level?.theme === "rooftops") {
      g.rect(0, 0, w, h);
      g.fill({ color: 0x1b1430 });
      g.rect(0, h * 0.42, w, h * 0.58);
      g.fill({ color: 0xc45c3e });
      g.rect(0, h * 0.62, w, h * 0.38);
      g.fill({ color: 0x2a2238 });
      g.circle(w * 0.78, h * 0.2, 38);
      g.fill({ color: 0xffb15a });
      g.circle(w * 0.78, h * 0.2, 52);
      g.fill({ color: 0xffb15a, alpha: 0.18 });
      return;
    }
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

  draw({ rider: view, elements, ropeHeld }: RideView, world: World): void {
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
    const slope = this.level ? this.lean.update(this.level, view, dt) : 0;
    const face = view.facing >= 0 ? 1 : -1;
    const popT = view.popAnim / OLLIE_POP_TICKS;
    const squashT = view.squash / LAND_SQUASH_TICKS;
    const crouch = view.crouch;
    const grab = view.grabPose;
    const crashed = world.crashTicks > 0;

    const board = this.boardGfx;
    board.clear();
    board.roundRect(-16, 6, 32, 6, 2);
    board.fill({ color: view.bail > 0 || crashed ? 0xaa4444 : 0xd8dde6 });
    board.circle(-10, 14, 3.2);
    board.circle(10, 14, 3.2);
    board.fill({ color: 0x22262e });
    board.rotation = (view.boardSpin + view.boardShove * 0.9) * face;
    board.scale.x = 1 - Math.abs(view.boardShove) * 0.35;
    board.y = view.grounded ? 0 : -popT * 6;
    board.pivot.set(0, 9);

    const body = this.bodyGfx;
    body.clear();
    const lower = crouch * 16 + grab * 8 + squashT * 8;
    const stretch = popT * 6;
    body.circle(0, -18 + lower - stretch, 7);
    body.fill({ color: 0xf0c9a0 });
    body.rect(-5, -12 + lower - stretch, 10, 16 - crouch * 4);
    body.fill({ color: crashed ? 0xff6b6b : 0x8ecae6 });

    if (grab > 0.05) {
      body.moveTo(-4, -2 + lower);
      body.lineTo(-10, 8);
      body.moveTo(4, -2 + lower);
      body.lineTo(10, 8);
      body.stroke({ width: 3, color: 0xf0c9a0 });
    }

    if (view.rope.anchor) {
      body.moveTo(4, -8 + lower).lineTo(HAND.x, HAND.y);
      body.stroke({ width: 3, color: 0xf0c9a0, cap: "round" });
    }

    if (popT > 0.05 && !view.grounded) {
      body.rect(-3, 2, 6, 8);
      body.fill({ color: 0x8ecae6 });
    }

    const ground = this.level ? sampleGround(this.level, view.x) : null;
    const contactY = view.grounded && ground ? ground.y : view.y - RIDE_HEIGHT;
    this.rider.pivot.set(0, 14);
    this.rider.x = view.x * SCALE;
    this.rider.y = -contactY * SCALE + 2.24;
    this.rider.scale.x = face * (1 + squashT * 0.18);
    this.rider.scale.y = 1 - squashT * 0.28;
    const lean = screenLean(slope);
    this.rider.rotation = crashed ? 1.1 * face : lean + (view.grounded ? 0 : -view.boardSpin * 0.08 * face);
    this.rider.updateLocalTransform();
    this.ropeView.draw(view, this.rider.localTransform.apply(HAND), dt, ropeHeld);
  }
}

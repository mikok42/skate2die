import { Application, Container, Graphics } from "pixi.js";
import { GREY_BOX_TRACK, LAND_SQUASH_TICKS, OLLIE_POP_TICKS, RIDE_HEIGHT } from "@skate2die/content";
import { lerp, type PlayerState, type World } from "@skate2die/sim";

const SCALE = 42;

export type ViewState = {
  x: number;
  y: number;
  facing: number;
  boardSpin: number;
  grabPose: number;
  crouch: number;
  popAnim: number;
  squash: number;
  grounded: boolean;
  bail: number;
};

export function snapshotView(p: PlayerState): ViewState {
  return {
    x: p.x,
    y: p.y,
    facing: p.facing,
    boardSpin: p.boardSpin,
    grabPose: p.grabPose,
    crouch: p.crouch,
    popAnim: p.popAnim,
    squash: p.squash,
    grounded: p.grounded,
    bail: p.bail,
  };
}

export function interpolateView(a: ViewState, b: ViewState, t: number): ViewState {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    facing: b.facing,
    boardSpin: lerp(a.boardSpin, b.boardSpin, t),
    grabPose: lerp(a.grabPose, b.grabPose, t),
    crouch: lerp(a.crouch, b.crouch, t),
    popAnim: lerp(a.popAnim, b.popAnim, t),
    squash: lerp(a.squash, b.squash, t),
    grounded: b.grounded,
    bail: b.bail,
  };
}

export class Renderer {
  readonly app: Application;
  private worldLayer = new Container();
  private trackGfx = new Graphics();
  private rider = new Container();
  private boardGfx = new Graphics();
  private bodyGfx = new Graphics();
  private camX = 3;
  private camY = 5;

  private constructor(app: Application) {
    this.app = app;
  }

  static async create(canvas: HTMLCanvasElement): Promise<Renderer> {
    const app = new Application();
    await app.init({
      canvas,
      resizeTo: window,
      background: "#2a2e36",
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });
    const renderer = new Renderer(app);
    renderer.rider.addChild(renderer.boardGfx);
    renderer.rider.addChild(renderer.bodyGfx);
    renderer.worldLayer.addChild(renderer.trackGfx);
    renderer.worldLayer.addChild(renderer.rider);
    app.stage.addChild(renderer.worldLayer);
    renderer.drawTrack();
    return renderer;
  }

  private drawTrack(): void {
    const g = this.trackGfx;
    g.clear();
    for (const line of GREY_BOX_TRACK.polylines) {
      if (line.length < 2) continue;
      const first = line[0]!;
      g.moveTo(first.x * SCALE, -first.y * SCALE);
      for (let i = 1; i < line.length; i++) {
        const p = line[i]!;
        g.lineTo(p.x * SCALE, -p.y * SCALE);
      }
      const last = line[line.length - 1]!;
      g.lineTo(last.x * SCALE, 80);
      g.lineTo(first.x * SCALE, 80);
      g.closePath();
      g.fill({ color: 0x6d7380 });
      g.moveTo(first.x * SCALE, -first.y * SCALE);
      for (let i = 1; i < line.length; i++) {
        const p = line[i]!;
        g.lineTo(p.x * SCALE, -p.y * SCALE);
      }
      g.stroke({ width: 4, color: 0xc5c9d1 });
    }
  }

  draw(view: ViewState, world: World): void {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    this.camX = lerp(this.camX, view.x, 0.12);
    this.camY = lerp(this.camY, view.y, 0.08);
    this.worldLayer.x = w * 0.35 - this.camX * SCALE;
    this.worldLayer.y = h * 0.62 + this.camY * SCALE;

    const face = view.facing >= 0 ? 1 : -1;
    const popT = view.popAnim / OLLIE_POP_TICKS;
    const squashT = view.squash / LAND_SQUASH_TICKS;
    const crouch = view.crouch;
    const grab = view.grabPose;

    const board = this.boardGfx;
    board.clear();
    board.roundRect(-16, 6, 32, 6, 2);
    board.fill({ color: view.bail > 0 ? 0xaa4444 : 0xd8dde6 });
    board.circle(-10, 14, 3.2);
    board.circle(10, 14, 3.2);
    board.fill({ color: 0x22262e });
    board.rotation = view.boardSpin * face;
    board.y = view.grounded ? 0 : -popT * 6;
    board.pivot.set(0, 9);

    const body = this.bodyGfx;
    body.clear();
    const lower = crouch * 16 + grab * 8 + squashT * 8;
    const stretch = popT * 6;
    body.circle(0, -18 + lower - stretch, 7);
    body.fill({ color: 0xf0c9a0 });
    body.rect(-5, -12 + lower - stretch, 10, 16 - crouch * 4);
    body.fill({ color: 0x8ecae6 });

    if (grab > 0.05) {
      body.moveTo(-4, -2 + lower);
      body.lineTo(-10, 8);
      body.moveTo(4, -2 + lower);
      body.lineTo(10, 8);
      body.stroke({ width: 3, color: 0xf0c9a0 });
    }

    if (popT > 0.05 && !view.grounded) {
      body.rect(-3, 2, 6, 8);
      body.fill({ color: 0x8ecae6 });
    }

    void world;
    void RIDE_HEIGHT;
    this.rider.x = view.x * SCALE;
    this.rider.y = -view.y * SCALE;
    this.rider.scale.x = face * (1 + squashT * 0.18);
    this.rider.scale.y = 1 - squashT * 0.28;
    this.rider.rotation = view.grounded ? 0 : -view.boardSpin * 0.08 * face;
  }
}

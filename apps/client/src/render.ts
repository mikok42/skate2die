import { Application, Container, Graphics } from "pixi.js";
import { GREY_BOX_TRACK, LAND_SQUASH_TICKS, OLLIE_POP_TICKS, RIDE_HEIGHT } from "@skate2die/content";
import { lerp, sampleGround, type PlayerState, type World } from "@skate2die/sim";

const SCALE = 42;
const SECTION_FILL = [0x5f8f6a, 0x6d7380, 0xc9844a, 0x4f7f9a, 0xd06a4f, 0x3f8f86, 0xc9a227, 0x7a6bb5, 0x4f6f9a];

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
  private sky = new Graphics();
  private worldLayer = new Container();
  private scenery = new Graphics();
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
      background: "#7ec8f0",
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });
    const renderer = new Renderer(app);
    renderer.rider.addChild(renderer.boardGfx);
    renderer.rider.addChild(renderer.bodyGfx);
    renderer.worldLayer.addChild(renderer.scenery);
    renderer.worldLayer.addChild(renderer.trackGfx);
    renderer.worldLayer.addChild(renderer.rider);
    app.stage.addChild(renderer.sky);
    app.stage.addChild(renderer.worldLayer);
    renderer.drawSky();
    renderer.drawScenery();
    renderer.drawTrack();
    return renderer;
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

  private drawScenery(): void {
    const g = this.scenery;
    g.clear();
    for (let x = -20; x < 440; x += 28) {
      const hill = 70 + ((x * 13) % 36);
      g.ellipse(x * SCALE, 40, 90, hill);
      g.fill({ color: x % 56 === 0 ? 0x6aa86a : 0x4f8f62 });
    }
    for (let x = 8; x < 420; x += 16) {
      const ground = sampleGround(GREY_BOX_TRACK, x);
      if (!ground) continue;
      const base = -ground.y * SCALE;
      g.rect(x * SCALE, base - 34, 5, 34);
      g.fill({ color: 0x6b4226 });
      g.circle(x * SCALE + 2, base - 46, 16);
      g.fill({ color: x % 32 < 16 ? 0x2f9e57 : 0x248a48 });
    }
    for (const cp of GREY_BOX_TRACK.checkpoints) {
      const ground = sampleGround(GREY_BOX_TRACK, cp);
      if (!ground) continue;
      const px = cp * SCALE;
      const py = -ground.y * SCALE;
      g.rect(px, py - 54, 4, 54);
      g.fill({ color: 0xf4f1ea });
      g.moveTo(px + 4, py - 54);
      g.lineTo(px + 28, py - 44);
      g.lineTo(px + 4, py - 34);
      g.closePath();
      g.fill({ color: 0xff5d73 });
    }
    const finish = sampleGround(GREY_BOX_TRACK, GREY_BOX_TRACK.finishX);
    if (finish) {
      const px = GREY_BOX_TRACK.finishX * SCALE;
      const py = -finish.y * SCALE;
      g.rect(px, py - 78, 6, 78);
      g.fill({ color: 0x22262e });
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          g.rect(px + 6 + col * 10, py - 78 + row * 10, 10, 10);
          g.fill({ color: (row + col) % 2 === 0 ? 0xf4f1ea : 0x22262e });
        }
      }
    }
  }

  private drawTrack(): void {
    const g = this.trackGfx;
    g.clear();
    GREY_BOX_TRACK.polylines.forEach((line, idx) => {
      if (line.length < 2) return;
      const first = line[0]!;
      g.moveTo(first.x * SCALE, -first.y * SCALE);
      for (let i = 1; i < line.length; i++) {
        const p = line[i]!;
        g.lineTo(p.x * SCALE, -p.y * SCALE);
      }
      const last = line[line.length - 1]!;
      g.lineTo(last.x * SCALE, 90);
      g.lineTo(first.x * SCALE, 90);
      g.closePath();
      g.fill({ color: SECTION_FILL[idx % SECTION_FILL.length]! });
      g.moveTo(first.x * SCALE, -first.y * SCALE);
      for (let i = 1; i < line.length; i++) {
        const p = line[i]!;
        g.lineTo(p.x * SCALE, -p.y * SCALE);
      }
      g.stroke({ width: 4, color: 0xf4efe4 });
    });

    for (const o of GREY_BOX_TRACK.obstacles) {
      const x = o.x * SCALE;
      const y = -(o.y + o.h) * SCALE;
      const w = o.w * SCALE;
      const h = o.h * SCALE;
      if (o.kind === "crate") {
        g.roundRect(x, y, w, h, 3);
        g.fill({ color: 0xd9843b });
        g.rect(x + 4, y + 4, w - 8, 4);
        g.fill({ color: 0xf0c27a });
      } else if (o.kind === "barrier") {
        g.rect(x, y, w, h);
        g.fill({ color: 0xe24b4b });
        g.rect(x, y + h * 0.35, w, 6);
        g.fill({ color: 0xf4f1ea });
      } else {
        g.moveTo(x + w * 0.5, y);
        g.lineTo(x + w, y + h);
        g.lineTo(x, y + h);
        g.closePath();
        g.fill({ color: 0xffb703 });
      }
    }
  }

  draw(view: ViewState, world: World): void {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    this.drawSky();
    this.camX = lerp(this.camX, view.x, 0.12);
    this.camY = lerp(this.camY, view.y, 0.08);
    this.worldLayer.x = w * 0.35 - this.camX * SCALE;
    this.worldLayer.y = h * 0.62 + this.camY * SCALE;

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
    body.fill({ color: crashed ? 0xff6b6b : 0x8ecae6 });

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

    void RIDE_HEIGHT;
    this.rider.x = view.x * SCALE;
    this.rider.y = -view.y * SCALE;
    this.rider.scale.x = face * (1 + squashT * 0.18);
    this.rider.scale.y = 1 - squashT * 0.28;
    this.rider.rotation = crashed ? 1.1 * face : view.grounded ? 0 : -view.boardSpin * 0.08 * face;
  }
}

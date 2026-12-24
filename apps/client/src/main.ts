import { TICK_DT, TICK_HZ } from "@skate2die/content";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";
import { cloneWorld, createWorld, playerSpeed, stepWorld, type World } from "@skate2die/sim";
import { InputBuffer } from "./input.ts";
import { interpolateView, Renderer, snapshotView, type ViewState } from "./render.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
const debugEl = document.querySelector<HTMLDivElement>("#debug");
const trickEl = document.querySelector<HTMLDivElement>("#trick");
if (!canvas || !debugEl || !trickEl) {
  throw new Error("missing DOM nodes");
}
const debugNode = debugEl;
const trickNode = trickEl;

const input = new InputBuffer();
input.bind(window);

let world: World = createWorld(1);
let prevView: ViewState = snapshotView(world.player);
let currView: ViewState = snapshotView(world.player);
let lastInput: Input = { ...EMPTY_INPUT };

function restart(): void {
  world = createWorld(1);
  prevView = snapshotView(world.player);
  currView = snapshotView(world.player);
}

function trickText(w: World): { text: string; bail: boolean } {
  const p = w.player;
  if (p.bail > 0) return { text: "BAIL", bail: true };
  if (!p.grounded && p.combo) return { text: p.combo, bail: false };
  if (p.lastTrick && p.trickAge < 90) return { text: p.lastTrick, bail: p.lastTrick === "BAIL" };
  return { text: "", bail: false };
}

const renderer = await Renderer.create(canvas);

let last = performance.now();
let acc = 0;
let fps = 0;
let frames = 0;
let fpsTimer = last;
let frameMs = 0;

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  frameMs = now - last;
  last = now;
  acc += dt;
  frames += 1;
  if (now - fpsTimer >= 250) {
    fps = (frames * 1000) / (now - fpsTimer);
    frames = 0;
    fpsTimer = now;
  }

  while (acc >= TICK_DT) {
    lastInput = input.sample(now);
    if (input.restartPressed) restart();
    prevView = snapshotView(world.player);
    stepWorld(world, lastInput);
    currView = snapshotView(world.player);
    acc -= TICK_DT;
  }

  const alpha = acc / TICK_DT;
  let view = interpolateView(prevView, currView, alpha);

  if (alpha > 0.001) {
    const ghost = cloneWorld(world);
    stepWorld(ghost, lastInput);
    view = interpolateView(currView, snapshotView(ghost.player), alpha);
  }

  renderer.draw(view, world);

  const p = world.player;
  debugNode.textContent =
    `fps ${fps.toFixed(0)}\n` +
    `frame ${frameMs.toFixed(1)} ms\n` +
    `tick ${world.tick}  (${TICK_HZ} Hz)\n` +
    `speed ${playerSpeed(world).toFixed(2)}\n` +
    `x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}  ${p.grounded ? "ground" : "air"}`;

  const trick = trickText(world);
  trickNode.textContent = trick.text;
  trickNode.classList.toggle("bail", trick.bail);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

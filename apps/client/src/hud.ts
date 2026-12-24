import { TICK_HZ } from "@skate2die/content";
import { playerSpeed, type World } from "@skate2die/sim";

export type FrameStats = { fps: number; frameMs: number };

/** Timer, trick name and debug numbers over the game. */
export class Hud {
  readonly #debug: HTMLElement;
  readonly #trick: HTMLElement;
  readonly #timer: HTMLElement;

  constructor(root: ParentNode) {
    this.#debug = find(root, "#debug");
    this.#trick = find(root, "#trick");
    this.#timer = find(root, "#timer");
  }

  update(world: World, { fps, frameMs }: FrameStats): void {
    const p = world.player;
    this.#debug.textContent =
      `fps ${fps.toFixed(0)}\n` +
      `frame ${frameMs.toFixed(1)} ms\n` +
      `tick ${world.tick}  (${TICK_HZ} Hz)\n` +
      `speed ${playerSpeed(world).toFixed(2)}  along ${p.speed.toFixed(2)}\n` +
      `x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}  ${p.grounded ? "ground" : "air"}`;

    const trick = trickText(world);
    this.#trick.textContent = trick.text;
    this.#trick.classList.toggle("bail", trick.bail);

    if (world.finished) this.#timer.textContent = `FINISH ${formatRun(world.finishTicks)}`;
    else this.#timer.textContent = formatRun(world.started ? world.runTicks : 0);
  }
}

function find(root: ParentNode, selector: string): HTMLElement {
  const node = root.querySelector<HTMLElement>(selector);
  if (!node) throw new Error(`missing ${selector}`);
  return node;
}

function formatRun(ticks: number): string {
  const total = ticks / TICK_HZ;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}

function trickText(w: World): { text: string; bail: boolean } {
  const p = w.player;
  if (w.crashTicks > 0) return { text: "CRASH", bail: true };
  if (w.finished) return { text: "FINISH", bail: false };
  if (p.bail > 0) return { text: "BAIL", bail: true };
  if (!p.grounded && p.combo) return { text: p.combo, bail: false };
  if (p.lastTrick && p.trickAge < 90) return { text: p.lastTrick, bail: p.lastTrick === "BAIL" };
  return { text: "", bail: false };
}

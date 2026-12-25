import { TICK_HZ } from "@skate2die/content";
import { comboLabel, pendingScore, playerSpeed, scoreModel, STREAK_WINDOW_TICKS, trickText, type World } from "@skate2die/sim";
import type { OnlineStatus } from "./online/online-ride.ts";
import { h } from "./dom.ts";
import { riderColour } from "./rider-sprite.ts";

export type FrameStats = { fps: number; frameMs: number };

/** Timer, trick name and debug numbers over the game. */
export class Hud {
  readonly #debug: HTMLElement;
  readonly #trick: HTMLElement;
  readonly #timer: HTMLElement;
  readonly #score: HTMLElement;
  readonly #jump: HTMLElement;
  readonly #riders: HTMLElement;
  readonly #banner: HTMLElement;
  readonly #notice: HTMLElement;

  constructor(root: ParentNode) {
    this.#debug = find(root, "#debug");
    this.#trick = find(root, "#trick");
    this.#timer = find(root, "#timer");
    this.#score = find(root, "#score");
    this.#jump = find(root, "#jump");
    this.#riders = find(root, "#riders");
    this.#banner = find(root, "#banner");
    this.#notice = find(root, "#notice");
  }

  update(world: World, { fps, frameMs }: FrameStats, online: OnlineStatus | null = null): void {
    this.#showOnline(online);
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
    this.#trick.classList.toggle("overlap", trick.text.includes("*"));

    if (world.finished) this.#timer.textContent = `FINISH ${formatRun(world.finishTicks)}`;
    else this.#timer.textContent = formatRun(world.started ? world.runTicks : 0);

    this.#score.textContent = scoreText(world);
    this.#score.classList.toggle("banked", world.score.flash === "banked" && world.score.flashTicks > 0);
    this.#score.classList.toggle(
      "lost",
      world.score.streakLostTicks > 0 || ((world.score.flash === "lost" || world.score.flash === "streak") && world.score.flashTicks > 0),
    );

    this.#jump.textContent =
      world.score.jumpHeightTicks > 0 ? `HEIGHT ${world.score.jumpHeight.toFixed(1)} m` : "";
  }

  #showOnline(online: OnlineStatus | null): void {
    this.#riders.hidden = !online;
    this.#banner.hidden = !online?.banner;
    this.#notice.hidden = !online?.notice;
    if (!online) return;
    this.#banner.textContent = online.banner ?? "";
    this.#notice.textContent = online.notice ?? "";
    const ping = online.pingMs === null ? "" : `ping ${online.pingMs.toFixed(0)} ms · `;
    this.#riders.replaceChildren();
    for (const { seat, name, isYou, connected } of online.riders) {
      const dot = h("span", { textContent: "● " });
      dot.style.color = `#${riderColour(seat).toString(16).padStart(6, "0")}`;
      const state = connected ? "" : " (connection lost)";
      this.#riders.append(dot, `${name}${isYou ? " (you)" : ""}${state}\n`);
    }
    this.#riders.append(`${ping}corrections ${online.corrections}`);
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

function scoreText(world: World): string {
  const score = world.score;
  const pending = pendingScore(score);
  const model = scoreModel(score.model);
  const label = comboLabel(score, score.pendingOllie > 0 || score.highOllie);
  const lines = [`SCORE ${score.total}`, model.label];
  if (label) {
    lines.push(label);
    const extra =
      score.model === "variety"
        ? `×${pending.multiplier || 1}`
        : score.model === "pairs"
          ? `bonus ${pending.bonus.toFixed(1)}`
          : "chain";
    lines.push(`pending ${pending.total.toFixed(1)}  ${extra}`);
  }
  const streak = pending.streak;
  if (streak > 0) {
    lines.push(`streak ${streak}  ×${pending.streakMultiplier.toFixed(2)}`);
    lines.push(streakBar(score.streakLeft));
  }
  if (score.flashTicks > 0 && score.flash === "banked") lines.push(`BANKED ${score.flashAmount}`);
  if (score.flashTicks > 0 && score.flash === "lost") lines.push(`LOST ${score.flashAmount.toFixed(1)}`);
  if (score.streakLostTicks > 0) lines.push("STREAK LOST");
  return lines.join("\n");
}

function streakBar(left: number): string {
  const width = 8;
  const filled = Math.max(0, Math.min(width, Math.round((left / STREAK_WINDOW_TICKS) * width)));
  return `${"█".repeat(filled)}${"░".repeat(width - filled)} ${(left / 64).toFixed(2)} s`;
}

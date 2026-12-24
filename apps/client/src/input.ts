import { POP_WINDOW_MS } from "@skate2die/content";
import { EMPTY_INPUT, type Input } from "@skate2die/protocol";

export type Action = "accel" | "reverse" | "brake" | "jump" | "up" | "grab" | "restart";

export type TimedEvent = {
  action: Action;
  down: boolean;
  t: number;
};

const KEY_MAP: Record<string, Action> = {
  KeyD: "accel",
  ArrowRight: "accel",
  KeyA: "reverse",
  ArrowLeft: "reverse",
  KeyS: "brake",
  ArrowDown: "grab",
  Space: "jump",
  ArrowUp: "up",
  KeyR: "restart",
};

export class InputBuffer {
  private events: TimedEvent[] = [];
  private held = new Set<Action>();
  private lastDownReleaseT = Number.NEGATIVE_INFINITY;
  private lastJumpPressT = Number.NEGATIVE_INFINITY;
  restartPressed = false;

  push(action: Action, down: boolean, t: number): void {
    this.events.push({ action, down, t });
  }

  /** Listens until `signal` aborts. */
  bind(target: Window, signal?: AbortSignal): void {
    target.addEventListener("keydown", (e) => {
      const action = KEY_MAP[e.code];
      if (!action) return;
      e.preventDefault();
      if (e.repeat) return;
      this.push(action, true, e.timeStamp);
    }, { signal });
    target.addEventListener("keyup", (e) => {
      const action = KEY_MAP[e.code];
      if (!action) return;
      e.preventDefault();
      this.push(action, false, e.timeStamp);
    }, { signal });
    target.addEventListener("blur", () => {
      const t = performance.now();
      for (const action of [...this.held]) {
        this.push(action, false, t);
      }
    }, { signal });
  }

  /**
   * Consume events with timestamps up to `now`.
   * A tap that went down and up between ticks still counts as pressed.
   */
  sample(now: number): Input {
    const pressed = new Set<Action>();
    const released = new Set<Action>();
    const pending = this.events;
    this.events = [];
    pending.sort((a, b) => a.t - b.t);
    let pop = false;
    for (const ev of pending) {
      if (ev.t > now) {
        this.events.push(ev);
        continue;
      }
      if (ev.down) {
        if (!this.held.has(ev.action)) pressed.add(ev.action);
        this.held.add(ev.action);
        if (ev.action === "jump") {
          this.lastJumpPressT = ev.t;
          if (ev.t - this.lastDownReleaseT <= POP_WINDOW_MS) pop = true;
        }
      } else {
        if (this.held.has(ev.action)) released.add(ev.action);
        this.held.delete(ev.action);
        if (ev.action === "grab") {
          this.lastDownReleaseT = ev.t;
          if (ev.t - this.lastJumpPressT <= POP_WINDOW_MS) pop = true;
        }
      }
    }
    this.restartPressed = pressed.has("restart");
    return {
      accel: this.held.has("accel") || pressed.has("accel"),
      reverse: this.held.has("reverse") || pressed.has("reverse"),
      brake: this.held.has("brake") || pressed.has("brake"),
      jump: this.held.has("jump") || pressed.has("jump"),
      jumpPressed: pressed.has("jump"),
      up: this.held.has("up") || pressed.has("up"),
      upPressed: pressed.has("up"),
      grab: this.held.has("grab") || pressed.has("grab"),
      pop,
    };
  }
}

export function emptyInput(): Input {
  return { ...EMPTY_INPUT };
}

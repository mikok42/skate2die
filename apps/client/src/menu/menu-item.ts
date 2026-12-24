import { h } from "../dom.ts";
import type { Setting } from "../settings.ts";

/** One row of a menu page. */
export interface MenuItem {
  readonly node: HTMLElement;
  /** The part of the row that takes the keyboard. */
  readonly control: HTMLElement;
}

export class ButtonItem implements MenuItem {
  readonly node: HTMLElement;
  readonly control: HTMLElement;

  constructor(label: string, run: () => void) {
    this.node = this.control = h("button", { className: "deck", onclick: run }, label);
  }
}

/** Switches an option on and off. */
export class ToggleItem implements MenuItem {
  readonly node: HTMLElement;
  readonly control: HTMLElement;

  constructor(label: string, setting: Setting<boolean>) {
    const state = h("span", { className: "state" });
    const show = (): void => {
      this.control.ariaChecked = String(setting.value);
      state.textContent = setting.value ? "On" : "Off";
    };
    this.node = this.control = h("button", { className: "deck", role: "switch" }, label, state);
    this.control.onclick = () => {
      setting.value = !setting.value;
      show();
    };
    show();
  }
}

/** Sets an option in percent. */
export class SliderItem implements MenuItem {
  readonly node: HTMLElement;
  readonly control: HTMLInputElement;

  constructor(label: string, setting: Setting<number>) {
    const state = h("output", { className: "state" });
    const show = (): void => {
      state.textContent = `${setting.value}%`;
      this.control.style.setProperty("--filled", state.textContent);
    };
    this.control = h("input", { type: "range", min: "0", max: "100", step: "5" });
    this.control.valueAsNumber = setting.value;
    this.control.oninput = () => {
      setting.value = this.control.valueAsNumber;
      show();
    };
    this.node = h("label", { className: "deck" }, label, this.control, state);
    show();
  }
}

export type Choices<T extends string> = Readonly<Record<T, { name: string; explanation: string }>>;

/** Picks one of a few values and explains the current one. A click takes the next, the arrow keys go both ways. */
export class ChoiceItem<T extends string> implements MenuItem {
  readonly node: HTMLElement;
  readonly control: HTMLElement;

  constructor(label: string, setting: Setting<T>, choices: Choices<T>) {
    const values = Object.keys(choices) as T[];
    const state = h("span", { className: "state" });
    const explanation = h("small", { ariaLive: "polite" });
    const show = (): void => {
      state.textContent = `‹ ${choices[setting.value].name} ›`;
      explanation.textContent = choices[setting.value].explanation;
    };
    const step = (by: number): void => {
      setting.value = values.at((values.indexOf(setting.value) + by) % values.length)!;
      show();
    };
    this.control = h("button", { className: "deck", onclick: () => step(1) }, label, state);
    this.control.addEventListener("keydown", ({ code }) => {
      if (code === "ArrowLeft") step(-1);
      if (code === "ArrowRight") step(1);
    });
    this.node = h("div", { className: "explained" }, this.control, explanation);
    show();
  }
}

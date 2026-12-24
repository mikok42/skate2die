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

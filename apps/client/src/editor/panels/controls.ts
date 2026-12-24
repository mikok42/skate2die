import type { Field, FieldValue } from "@skate2die/sim";
import { h } from "../../dom.ts";

/** An input for one value. */
export interface Control {
  readonly node: HTMLElement;
  /** Shows the value from the level, unless the user is typing. */
  sync(value: FieldValue): void;
}

/** Passes on a new value. Returns false if the level refused it. */
export type Commit<T extends FieldValue = FieldValue> = (value: T) => boolean;

export class TextControl implements Control {
  readonly node = h("input", { type: "text", spellcheck: false });
  #value = "";

  constructor(commit: Commit<string>) {
    this.node.addEventListener("input", () => this.node.classList.toggle("invalid", !commit(this.node.value)));
    this.node.addEventListener("blur", () => this.#show());
  }

  sync(value: FieldValue): void {
    this.#value = String(value);
    if (document.activeElement !== this.node) this.#show();
  }

  #show(): void {
    this.node.value = this.#value;
    this.node.classList.remove("invalid");
  }
}

export class NumberControl implements Control {
  readonly node = h("input", { type: "number" });
  #value = 0;

  constructor({ min, max, step }: { min?: number; max?: number; step: number }, commit: Commit<number>) {
    if (min !== undefined) this.node.min = String(min);
    if (max !== undefined) this.node.max = String(max);
    this.node.step = String(step);
    this.node.addEventListener("input", () => {
      const value = this.node.valueAsNumber;
      this.node.classList.toggle("invalid", Number.isNaN(value) || !commit(value));
    });
    this.node.addEventListener("blur", () => this.#show());
  }

  sync(value: FieldValue): void {
    this.#value = Number(value);
    if (document.activeElement !== this.node) this.#show();
  }

  #show(): void {
    this.node.value = String(this.#value);
    this.node.classList.remove("invalid");
  }
}

export class ToggleControl implements Control {
  readonly node = h("input", { type: "checkbox" });

  constructor(commit: Commit<boolean>) {
    this.node.addEventListener("change", () => commit(this.node.checked));
  }

  sync(value: FieldValue): void {
    this.node.checked = Boolean(value);
  }
}

export class ChoiceControl implements Control {
  readonly node: HTMLSelectElement;

  constructor(options: readonly string[], commit: Commit<string>) {
    this.node = h("select", {}, ...options.map((option) => h("option", { value: option }, option)));
    this.node.addEventListener("change", () => commit(this.node.value));
  }

  sync(value: FieldValue): void {
    this.node.value = String(value);
  }
}

/** The control for a property, chosen by the kind of its field. */
export function controlFor(field: Field, commit: Commit): Control {
  switch (field.kind) {
    case "number":
      return new NumberControl(field, commit);
    case "toggle":
      return new ToggleControl(commit);
    case "choice":
      return new ChoiceControl(field.options, commit);
  }
}

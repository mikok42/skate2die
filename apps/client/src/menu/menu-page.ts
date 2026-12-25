import { h } from "../dom.ts";
import type { MenuItem } from "./menu-item.ts";

/** A title with rows under it. One row is always chosen: the one with the focus. */
export class MenuPage {
  readonly node: HTMLElement;
  readonly #items: readonly MenuItem[];
  #chosen = 0;

  constructor(title: string, items: readonly MenuItem[], note?: string) {
    this.#items = items;
    const explanation = note ? [h("p", { className: "note" }, note)] : [];
    this.node = h("section", { className: "page", ariaLabel: title }, heading(title), ...explanation, ...items.map(({ node }) => node));
    items.forEach(({ node, control }, i) => {
      node.style.setProperty("--order", String(i));
      node.addEventListener("pointermove", () => this.#choose(i));
      control.addEventListener("focus", () => (this.#chosen = i));
    });
  }

  /** Gives the focus to the chosen row. */
  focus(): void {
    this.#items[this.#chosen]?.control.focus();
  }

  move(step: number): void {
    const count = this.#items.length;
    this.#choose((this.#chosen + step + count) % count);
  }

  #choose(index: number): void {
    this.#chosen = index;
    this.focus();
  }
}

/** Every letter is on its own, so that they can jump one after another. */
function heading(title: string): HTMLElement {
  const letters = [...title].map((letter, i) => {
    const node = h("span", { ariaHidden: "true", className: /\d/.test(letter) ? "digit" : "" }, letter);
    node.style.setProperty("--order", String(i));
    return node;
  });
  return h("h1", { ariaLabel: title }, ...letters);
}

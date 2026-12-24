import { h } from "../dom.ts";
import type { MenuPage } from "./menu-page.ts";

const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };

/** Pages over the game, one on top of another. Listens to the keyboard only while it is open. */
export class Menu {
  readonly #root: HTMLElement;
  #pages: MenuPage[] = [];
  #keyboard: AbortController | null = null;

  constructor(root: HTMLElement) {
    this.#root = root;
  }

  /** Shows a first page, in place of any other. */
  open(page: MenuPage): void {
    this.close();
    this.#keyboard = new AbortController();
    window.addEventListener("keydown", (event) => this.#onKey(event), { signal: this.#keyboard.signal });
    this.push(page);
  }

  close(): void {
    this.#keyboard?.abort();
    this.#keyboard = null;
    this.#pages = [];
    this.#root.replaceChildren();
  }

  push(page: MenuPage): void {
    this.#pages.push(page);
    this.#show(page);
  }

  /** Returns false on the first page, where there is nothing to go back to. */
  back(): boolean {
    const page = this.#pages.at(-2);
    if (!page) return false;
    this.#pages.pop();
    this.#show(page);
    return true;
  }

  #show(page: MenuPage): void {
    this.#root.replaceChildren(page.node, h("footer", {}, "↑ ↓ choose · ← → change · Enter select · Esc back"));
    page.focus();
  }

  #onKey(event: KeyboardEvent): void {
    const step = STEPS[event.code];
    if (step !== undefined) {
      event.preventDefault();
      this.#pages.at(-1)?.move(step);
    } else if (event.code === "Enter" && event.repeat) {
      // A key still held from the page before must not press the button that just appeared.
      event.preventDefault();
    }
  }
}

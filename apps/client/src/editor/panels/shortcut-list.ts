import { h } from "../../dom.ts";
import type { Shortcuts } from "../shortcuts.ts";

export function shortcutList({ all }: Shortcuts): HTMLElement {
  const rows = all.flatMap(({ display, label }) => [h("dt", {}, h("kbd", {}, display)), h("dd", {}, label)]);
  return h("details", {}, h("summary", {}, "Shortcuts"), h("dl", {}, ...rows));
}

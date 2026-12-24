import { h } from "../../dom.ts";
import type { Editor } from "../editor.ts";
import type { EditorCanvas } from "../editor-canvas.ts";

/** What the tool does, or the last message, and where the pointer is. */
export class StatusBar {
  constructor(editor: Editor, canvas: EditorCanvas, root: HTMLElement) {
    const text = h("span", { role: "status" });
    const position = h("span", { className: "position" });
    root.append(text, position);

    const update = () => {
      text.textContent = editor.message || editor.tool.hint;
      text.classList.toggle("message", editor.message !== "");
    };
    editor.onChange(update);
    update();

    addEventListener("pointermove", () => {
      const at = canvas.pointerAt;
      position.textContent = at ? `x ${at.x.toFixed(2)}  y ${at.y.toFixed(2)}` : "";
    });
  }
}

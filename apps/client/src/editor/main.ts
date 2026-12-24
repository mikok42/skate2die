import { GREY_BOX_LEVEL } from "@skate2die/sim";
import { byId } from "../dom.ts";
import { Editor } from "./editor.ts";
import { EditorCanvas } from "./editor-canvas.ts";
import { LevelFile } from "./level-file.ts";
import { LevelStore } from "./level-store.ts";
import { Inspector } from "./panels/inspector.ts";
import { Palette } from "./panels/palette.ts";
import { shortcutList } from "./panels/shortcut-list.ts";
import { StatusBar } from "./panels/status-bar.ts";
import { Toolbar } from "./panels/toolbar.ts";
import { PlayMode } from "./play-mode.ts";
import { Shortcuts } from "./shortcuts.ts";
import { SelectTool } from "./tools/select-tool.ts";
import { TerrainTool } from "./tools/terrain-tool.ts";

const editor = new Editor();
const canvas = await EditorCanvas.create(editor, byId("canvas"));
const file = new LevelFile(editor, new LevelStore(), () => canvas.showStart());
const play = await PlayMode.create(editor, byId("game") as HTMLCanvasElement, byId("hud"));

/** Esc backs out one step at a time: the ride, a half-drawn line, the tool, the selection. */
function back(): void {
  if (play.isPlaying) play.stop();
  else if (editor.tool.cancel()) canvas.invalidate();
  else if (editor.tool instanceof TerrainTool && editor.selection) editor.select(null);
  else if (!(editor.tool instanceof SelectTool)) editor.use(new SelectTool(editor));
  else editor.select(null);
}

const shortcuts = new Shortcuts(
  [
    { keys: ["KeyP"], display: "P", label: "Play, or back to editing", run: () => play.toggle(), whilePlaying: true },
    { keys: ["Escape"], display: "Esc", label: "Back", run: back, whilePlaying: true },
    { keys: ["KeyV"], display: "V", label: "Select", run: () => editor.use(new SelectTool(editor)) },
    { keys: ["KeyT"], display: "T", label: "Draw ground", run: () => editor.use(new TerrainTool(editor)) },
    { keys: ["KeyG"], display: "G", label: "Grid on or off", run: () => editor.toggleGrid() },
    { keys: ["KeyF"], display: "F", label: "Show the whole level", run: () => canvas.fit() },
    { keys: ["Equal", "Shift+Equal", "NumpadAdd"], display: "+", label: "Zoom in", run: () => canvas.zoomBy(1.25) },
    { keys: ["Minus", "NumpadSubtract"], display: "−", label: "Zoom out", run: () => canvas.zoomBy(0.8) },
    { keys: ["Mod+KeyD"], display: "⌘D", label: "Duplicate", run: () => editor.duplicateSelection() },
    { keys: ["Backspace", "Delete"], display: "⌫", label: "Delete", run: () => editor.removeSelection() },
    { keys: ["ArrowLeft"], display: "←", label: "Nudge left", run: () => editor.nudgeSelection(-1, 0) },
    { keys: ["ArrowRight"], display: "→", label: "Nudge right", run: () => editor.nudgeSelection(1, 0) },
    { keys: ["ArrowUp"], display: "↑", label: "Nudge up", run: () => editor.nudgeSelection(0, 1) },
    { keys: ["ArrowDown"], display: "↓", label: "Nudge down", run: () => editor.nudgeSelection(0, -1) },
    { keys: ["Mod+KeyZ"], display: "⌘Z", label: "Undo", run: () => editor.undo() },
    { keys: ["Mod+Shift+KeyZ"], display: "⇧⌘Z", label: "Redo", run: () => editor.redo() },
    { keys: ["Mod+KeyS"], display: "⌘S", label: "Save", run: () => void file.save() },
  ],
  () => play.isPlaying,
);
shortcuts.bind(window);

new Toolbar(editor, file, play, byId("toolbar"));
new Palette(editor, byId("palette"));
byId("palette").append(shortcutList(shortcuts));
new Inspector(editor, byId("inspector"));
new StatusBar(editor, canvas, byId("status"));

addEventListener("beforeunload", (event) => {
  if (editor.isDirty && editor.canUndo) event.preventDefault();
});

await file.openInitial(GREY_BOX_LEVEL.data.id);

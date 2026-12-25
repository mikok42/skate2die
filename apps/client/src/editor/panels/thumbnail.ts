import { defaultsOf, ELEMENTS } from "@skate2die/sim";
import { CanvasBrush } from "../canvas-brush.ts";
import { h } from "../../dom.ts";

const WIDTH = 44;
const HEIGHT = 32;
const MARGIN = 0.85;

/** A small picture of an element type with its default properties. */
export function thumbnail(type: string): HTMLCanvasElement {
  const element = ELEMENTS.create(type, defaultsOf(ELEMENTS.get(type).fields));
  const { left, right, bottom, top } = element.shape.bounds;
  const density = window.devicePixelRatio || 1;
  const canvas = h("canvas", { width: WIDTH * density, height: HEIGHT * density });
  const context = canvas.getContext("2d")!;
  const scale = Math.min(WIDTH / (right - left), HEIGHT / (top - bottom)) * MARGIN * density;
  context.translate(canvas.width / 2, canvas.height / 2);
  context.scale(scale, -scale);
  context.translate(-(left + right) / 2, -(bottom + top) / 2);
  const brush = new CanvasBrush(context);
  element.paintBase(brush);
  element.paint(brush, element.initialState());
  return canvas;
}

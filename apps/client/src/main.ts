import { GREY_BOX_LEVEL } from "@skate2die/sim";
import { Hud } from "./hud.ts";
import { Renderer } from "./render.ts";
import { RideScreen } from "./ride-screen.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
if (!canvas) throw new Error("missing #game");

const screen = new RideScreen(await Renderer.create(canvas), new Hud(document));
screen.start(GREY_BOX_LEVEL);

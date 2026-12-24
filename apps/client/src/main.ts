import { GREY_BOX_LEVEL } from "@skate2die/sim";
import { byId } from "./dom.ts";
import { Game } from "./game.ts";
import { Hud } from "./hud.ts";
import { Menu } from "./menu/menu.ts";
import { Music } from "./music/music.ts";
import { PURE_RACEWAY } from "./music/pure-raceway.ts";
import { Renderer } from "./render.ts";
import { RideScreen } from "./ride-screen.ts";
import { Settings, siteStorage } from "./settings.ts";

const settings = new Settings(siteStorage());
new Music(PURE_RACEWAY, settings).startOnFirstAction(window);

const renderer = await Renderer.create(byId("game") as HTMLCanvasElement);
const screen = new RideScreen(renderer, new Hud(document), settings.scoring);
const game = new Game(GREY_BOX_LEVEL, screen, new Menu(byId("menu")), settings);
game.bind(window, byId("pause"));
game.showMainMenu();

import { GREY_BOX_LEVEL_FILE, ROOFTOP_LEVEL_FILE } from "@skate2die/content";
import { Level } from "./level.ts";

/** The course the game opens with. */
export const GREY_BOX_LEVEL = Level.parse(GREY_BOX_LEVEL_FILE);

/** The second course, with the new obstacles. */
export const ROOFTOP_LEVEL = Level.parse(ROOFTOP_LEVEL_FILE);

/** Courses the menu offers. The first one is the default. */
export const COURSES = [GREY_BOX_LEVEL, ROOFTOP_LEVEL] as const;

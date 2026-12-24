import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { LEVEL_ID } from "../../../packages/sim/src/level/format.ts";
import type { LevelSummary } from "../src/editor/endpoint.ts";

/** The folder of level files in the repo. */
export class LevelFiles {
  readonly #dir: string;

  constructor(dir: string) {
    this.#dir = dir;
  }

  async list(): Promise<LevelSummary[]> {
    const files = (await readdir(this.#dir)).filter((file) => file.endsWith(".json")).sort();
    return Promise.all(
      files.map(async (file) => {
        const id = file.slice(0, -".json".length);
        return { id, name: nameIn(await this.read(id)) ?? id };
      }),
    );
  }

  read(id: string): Promise<string> {
    return readFile(this.#path(id), "utf8");
  }

  write(id: string, text: string): Promise<void> {
    return writeFile(this.#path(id), text);
  }

  /** The id check also keeps every path inside the folder. */
  #path(id: string): string {
    if (!LEVEL_ID.test(id)) throw new Error(`"${id}" is not a level id`);
    return join(this.#dir, `${id}.json`);
  }
}

/** A broken file still shows up in the list, so that opening it can say what is wrong. */
function nameIn(text: string): string | null {
  try {
    const { name } = JSON.parse(text) as { name?: unknown };
    return typeof name === "string" ? name : null;
  } catch {
    return null;
  }
}

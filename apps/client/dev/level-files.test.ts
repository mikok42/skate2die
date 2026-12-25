import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LEVELS_ENDPOINT } from "../src/editor/endpoint.ts";
import { levelFilesPlugin } from "./level-files-plugin.ts";

const LEVEL = { format: 1, id: "tiny", name: "Tiny", spawnX: 1, terrain: [[{ x: 0, y: 1 }, { x: 9, y: 1 }]], elements: [] };

describe("level files endpoint", () => {
  let dir: string;
  let server: ViteDevServer;
  let url: string;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "skate2die-levels-"));
    const sim = fileURLToPath(new URL("../../../packages/sim/src/index.ts", import.meta.url));
    server = await createServer({
      configFile: false,
      logLevel: "silent",
      plugins: [levelFilesPlugin(dir)],
      resolve: { alias: { "@skate2die/sim": sim } },
      server: { host: "127.0.0.1", port: 0, ws: false },
    });
    await server.listen();
    url = new URL(LEVELS_ENDPOINT, server.resolvedUrls!.local[0]).href;
  });

  afterAll(async () => {
    await server.close();
    await rm(dir, { recursive: true });
  });

  function put(id: string, level: unknown): Promise<Response> {
    return fetch(`${url}/${id}`, { method: "PUT", body: JSON.stringify(level) });
  }

  it("saves a level, lists it and reads it back", async () => {
    expect((await put("tiny", LEVEL)).status).toBe(200);
    expect(await (await fetch(url)).json()).toEqual([{ id: "tiny", name: "Tiny" }]);
    expect(await (await fetch(`${url}/tiny`)).json()).toEqual({
      format: 2,
      id: "tiny",
      name: "Tiny",
      spawnX: 1,
      terrain: [{ colour: 0x5f8f6a, points: [{ x: 0, y: 1 }, { x: 9, y: 1 }] }],
      elements: [],
    });
  });

  it("refuses broken levels and paths outside the folder", async () => {
    expect((await put("tiny", { ...LEVEL, terrain: [] })).status).toBe(400);
    expect((await put("other", LEVEL)).status).toBe(400);
    expect((await put("..%2Fevil", { ...LEVEL, id: "../evil" })).status).toBe(400);
    expect((await fetch(`${url}/..%2F..%2Fpackage`)).status).toBe(400);
    expect(await (await fetch(url)).json()).toHaveLength(1);
  });
});

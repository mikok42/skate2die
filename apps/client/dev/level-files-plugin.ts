import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { normalizePath, type Plugin, type ViteDevServer } from "vite";
import { LEVELS_ENDPOINT } from "../src/editor/endpoint.ts";
import { LevelFiles } from "./level-files.ts";

const MAX_BODY_BYTES = 5_000_000;

/** Lets the editor save levels into the repo. Exists only in the dev server, never in a build. */
export function levelFilesPlugin(dir: string): Plugin {
  const files = new LevelFiles(dir);
  const prefix = `${normalizePath(resolve(dir))}/`;
  return {
    name: "skate2die:level-files",
    apply: "serve",

    configureServer(server) {
      server.middlewares.use(LEVELS_ENDPOINT, (req, res) => {
        const id = decodeURIComponent((req.url ?? "/").split("?")[0]!.slice(1));
        respond(server, files, id, req, res).catch((error: unknown) => {
          send(res, 400, { error: error instanceof Error ? error.message : String(error) });
        });
      });
    },

    /** Without this, saving the default course would reload the editor and lose its undo history. */
    hotUpdate({ file }) {
      if (file.startsWith(prefix)) return [];
    },
  };
}

async function respond(
  server: ViteDevServer,
  files: LevelFiles,
  id: string,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  if (req.method === "GET") return send(res, 200, id ? JSON.parse(await files.read(id)) : await files.list());
  if (req.method !== "PUT") return send(res, 405, { error: `${req.method} is not supported` });

  // Loaded through the server, so that a new element type counts without a restart.
  const sim = (await server.ssrLoadModule("@skate2die/sim")) as typeof import("@skate2die/sim");
  const level = sim.parseLevel(JSON.parse(await readBody(req)));
  if (level.id !== id) throw new Error(`Level "${level.id}" cannot be saved as "${id}"`);
  await files.write(id, sim.serializeLevel(level));
  send(res, 200, { id });
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error("The level file is too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}

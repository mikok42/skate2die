import { fileURLToPath } from "node:url";
import { build, type Rolldown } from "vite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LEVELS_ENDPOINT } from "../src/editor/endpoint.ts";

describe("production build", () => {
  afterEach(() => void vi.unstubAllEnvs());

  it("contains the game but neither the editor nor its endpoint", async () => {
    // Vitest sets it to "test", which Vite takes for development.
    vi.stubEnv("NODE_ENV", "production");
    const root = fileURLToPath(new URL("..", import.meta.url));
    const result = (await build({ root, logLevel: "silent", build: { write: false } })) as Rolldown.RolldownOutput;
    const files = result.output.map(({ fileName }) => fileName);
    const modules = result.output.flatMap((file) => (file.type === "chunk" ? Object.keys(file.modules) : []));
    const code = result.output.map((file) => (file.type === "chunk" ? file.code : String(file.source))).join("\n");

    expect(files.filter((file) => file.endsWith(".html"))).toEqual(["index.html"]);
    expect(modules.some((id) => id.endsWith("/src/main.ts"))).toBe(true);
    expect(modules.filter((id) => id.includes("/editor/") || id.includes("/dev/"))).toEqual([]);
    expect(code).not.toContain(LEVELS_ENDPOINT);
    expect(code).not.toContain("editor.html");
  }, 30_000);
});

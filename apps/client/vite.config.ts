import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { levelFilesPlugin } from "./dev/level-files-plugin.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig({
  plugins: [levelFilesPlugin(`${root}/packages/content/src/levels`)],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      "@skate2die/content": `${root}/packages/content/src/index.ts`,
      "@skate2die/netcode": `${root}/packages/netcode/src/index.ts`,
      "@skate2die/protocol": `${root}/packages/protocol/src/index.ts`,
      "@skate2die/sim": `${root}/packages/sim/src/index.ts`,
    },
  },
});

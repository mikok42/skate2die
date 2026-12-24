import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      "@skate2die/content": `${root}/packages/content/src/index.ts`,
      "@skate2die/protocol": `${root}/packages/protocol/src/index.ts`,
      "@skate2die/sim": `${root}/packages/sim/src/index.ts`,
    },
  },
});

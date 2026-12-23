import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The panel reaches the Worker through this proxy, so the secret never gets to the browser.
const secretsFile = new URL("../api/.dev.vars", import.meta.url);
const { VOICE_SECRET } = existsSync(secretsFile) ? parseEnv(readFileSync(secretsFile, "utf8")) : {};
const voiceHeaders = VOICE_SECRET ? { authorization: `Bearer ${VOICE_SECRET}` } : undefined;

export default defineConfig({
  plugins: [
    tanstackRouter({
      generatedRouteTree: "./src/app/route-tree.gen.ts",
      routesDirectory: "./src/app/routes",
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
  ],
  resolve: { alias: { "~": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    proxy: {
      "/trpc": "http://127.0.0.1:8791",
      "/voice/": { target: "http://127.0.0.1:8791", headers: voiceHeaders },
    },
  },
});

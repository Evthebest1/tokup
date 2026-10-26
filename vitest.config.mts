import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"],
    // DB tests boot Postgres (PGlite/WASM) and run every migration: ~3s idle,
    // well past vitest's 5s default when the machine is busy (e.g. next dev compiling).
    testTimeout: 30_000,
  },
});

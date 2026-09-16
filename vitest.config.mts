import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Node environment, not jsdom: everything under `src/lib/db/` is server-side
 * by construction — `patch.ts` is pure, the rest touches `fs`. A DOM here
 * would only hide an accidental `window` reference.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});

import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@kawasaki-as/core": path.join(rootDir, "packages/core/src/index.ts")
    }
  },
  test: {
    include: ["packages/*/src/__tests__/**/*.test.ts"],
    environment: "node"
  }
});

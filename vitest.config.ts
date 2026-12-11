import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Full-game simulation tests are CPU-heavy and can exceed the 5s
    // default on shared CI runners, causing flaky timeouts.
    testTimeout: 60000,
  },
});

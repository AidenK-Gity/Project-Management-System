import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // This package is presentational (React components styled inline) —
    // there's no pure logic here worth isolating yet, unlike core/canvas.
    passWithNoTests: true,
  },
});

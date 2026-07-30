import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    css: true,
    environment: "node",
    include: ["tests/{content,unit,simulation,integration}/**/*.test.ts"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "coverage",
      include: ["src/**/*.ts"],
      exclude: ["src/env.d.ts", "src/main.ts"],
    },
  },
});

import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const isTestBuild = mode === "test";

  return {
    build: {
      emptyOutDir: true,
      outDir: isTestBuild ? "dist-test" : "dist",
    },
    define: {
      __TD_TEST_BUILD__: JSON.stringify(isTestBuild),
    },
  };
});

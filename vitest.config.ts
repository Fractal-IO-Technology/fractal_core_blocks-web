import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      "packages/*",
      // Repository-wide rules, such as the dependency rule enforced by eslint.config.js.
      { test: { name: "repository", include: ["test/**/*.test.ts"] } },
      // The layout gate's rule and page (the browser run itself is the CI `layout` job).
      { test: { name: "layout-gate", include: ["layout-gate/**/*.test.ts"] } },
    ],
  },
});

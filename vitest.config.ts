import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      "packages/*",
      // Repository-wide rules, such as the dependency rule enforced by eslint.config.js.
      { test: { name: "repository", include: ["test/**/*.test.ts"] } },
    ],
  },
});

import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "renderer-core",
    environment: "node",
    include: ["test/**/*.test.ts"],
    // The first strategies arrive with the block migration (odd/tasks/react-renderer.md, T3).
    passWithNoTests: true,
  },
});

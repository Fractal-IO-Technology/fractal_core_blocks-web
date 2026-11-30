import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "renderer-core",
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});

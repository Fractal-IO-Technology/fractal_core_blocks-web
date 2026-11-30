import { fileURLToPath } from "node:url";
import { defineProject } from "vitest/config";

export default defineProject({
  // Tests run against the core's source, so they never need a fresh build of it.
  resolve: {
    alias: { "@fractalio/renderer-core": fileURLToPath(new URL("../renderer-core/src/index.ts", import.meta.url)) },
  },
  test: {
    name: "react",
    include: ["test/**/*.test.{ts,tsx}"],
    // The first components arrive with FractalScreen (odd/tasks/react-renderer.md, T4).
    passWithNoTests: true,
  },
});

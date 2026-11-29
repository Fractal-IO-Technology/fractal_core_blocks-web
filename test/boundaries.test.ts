// The dependency rule in eslint.config.js: each case lints one import from a file in one layer.
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint({ cwd: fileURLToPath(new URL("..", import.meta.url)) });

/** The no-restricted-imports messages ESLint reports for `source` placed at `filePath`. */
async function restrictions(filePath: string, source: string): Promise<string[]> {
  const [result] = await eslint.lintText(`import { x } from "${source}";\nexport const y = x;\n`, { filePath });
  return (result?.messages ?? []).filter((message) => message.ruleId === "no-restricted-imports").map((message) => message.message);
}

const CORE = "packages/renderer-core/src";

describe("renderer-core stays free of React", () => {
  it.each(["react", "react-dom", "react-dom/client", "react/jsx-runtime", "lucide-react", "@fractalio/react"])("rejects %s", async (source) => {
    expect(await restrictions(`${CORE}/domain/a.ts`, source)).toHaveLength(1);
    expect(await restrictions(`${CORE}/adapters/a.ts`, source)).toHaveLength(1);
  });

  it("accepts the spec package", async () => {
    expect(await restrictions(`${CORE}/domain/a.ts`, "@fractalio/spec")).toEqual([]);
  });
});

describe("renderer-core layers point inward", () => {
  it("rejects outer layers from the domain", async () => {
    const domainRule = [expect.stringContaining("the domain depends on nothing outside itself.")];
    expect(await restrictions(`${CORE}/domain/a.ts`, "../application/b.ts")).toEqual(domainRule);
    expect(await restrictions(`${CORE}/domain/a.ts`, "../adapters/b.ts")).toEqual(domainRule);
  });

  it("rejects adapters from the application", async () => {
    expect(await restrictions(`${CORE}/application/a.ts`, "../adapters/b.ts")).toHaveLength(1);
  });

  it("accepts inward imports", async () => {
    expect(await restrictions(`${CORE}/domain/a.ts`, "./b.ts")).toEqual([]);
    expect(await restrictions(`${CORE}/application/a.ts`, "../domain/b.ts")).toEqual([]);
    expect(await restrictions(`${CORE}/adapters/a.ts`, "../application/b.ts")).toEqual([]);
    expect(await restrictions(`${CORE}/adapters/a.ts`, "../domain/b.ts")).toEqual([]);
  });
});

describe("@fractalio/react uses only the core's public entry", () => {
  it("accepts the entry", async () => {
    expect(await restrictions("packages/react/src/a.tsx", "@fractalio/renderer-core")).toEqual([]);
    expect(await restrictions("packages/react/src/a.tsx", "react")).toEqual([]);
  });

  it.each(["@fractalio/renderer-core/src/domain/a.ts", "@fractalio/renderer-core/dist/index.js", "../../renderer-core/src/index.ts"])("rejects %s", async (source) => {
    expect(await restrictions("packages/react/src/a.tsx", source)).toHaveLength(1);
  });
});

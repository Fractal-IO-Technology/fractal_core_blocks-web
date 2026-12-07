/**
 * Each package's README is the page npm shows for it. Its examples are the repository README's,
 * verbatim, so the tests that run those examples cover them too, and its install line names the
 * package with exactly the peer dependencies its manifest asks for.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const read = (path: string): string => readFileSync(join(root, path), "utf8");

interface Manifest {
  readonly name: string;
  readonly repository: { readonly url: string; readonly directory: string };
  readonly peerDependencies?: Readonly<Record<string, string>>;
}

const codeBlocks = (markdown: string): { language: string; code: string }[] =>
  [...markdown.matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)].map((match) => ({ language: match[1] ?? "", code: match[2] ?? "" }));

const repositoryReadme = read("README.md");

describe.each(["packages/renderer-core", "packages/react"])("the README of %s", (dir) => {
  const manifest = JSON.parse(read(join(dir, "package.json"))) as Manifest;
  const readme = existsSync(join(root, dir, "README.md")) ? read(join(dir, "README.md")) : "";

  it("opens with the package name", () => {
    expect(readme.split("\n")[0]).toBe(`# ${manifest.name}`);
  });

  it("installs the package with exactly its peer dependencies", () => {
    const install = ["npm install", manifest.name, ...Object.keys(manifest.peerDependencies ?? {})].join(" ");

    expect(codeBlocks(readme).filter((block) => block.language === "bash")).toEqual([{ language: "bash", code: `${install}\n` }]);
  });

  it("shows only examples the repository README has, verbatim", () => {
    const examples = codeBlocks(readme).filter((block) => block.language !== "bash");

    expect(examples.length).toBeGreaterThan(0);
    for (const example of examples) expect(repositoryReadme).toContain(`\`\`\`${example.language}\n${example.code}\`\`\``);
  });

  it("links to the repository README for the rest", () => {
    const repository = manifest.repository.url.replace(/^git\+/, "").replace(/\.git$/, "");

    expect(readme).toContain(`(${repository}#readme)`);
  });
});

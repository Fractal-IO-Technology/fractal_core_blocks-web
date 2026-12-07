/**
 * `CHANGELOG.md` opens with the section of the version both packages carry, so a release tag never
 * publishes a version the changelog does not describe.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const versionOf = (dir: string): string => (JSON.parse(readFileSync(join(root, dir, "package.json"), "utf8")) as { version: string }).version;

describe("CHANGELOG.md", () => {
  const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
  const sections = [...changelog.matchAll(/^## (\S+)/gm)].map((match) => match[1]);

  it("opens with the version both packages carry", () => {
    expect(versionOf("packages/react")).toBe(versionOf("packages/renderer-core"));
    expect(sections[0]).toBe(versionOf("packages/renderer-core"));
  });

  it("names each version once", () => {
    expect(new Set(sections).size).toBe(sections.length);
  });
});

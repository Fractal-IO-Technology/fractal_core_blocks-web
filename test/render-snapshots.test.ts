import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BlockRegistry, defaultRegistry, renderBlock } from "../packages/renderer-core/src/index.ts";
import type { RenderContext } from "../packages/renderer-core/src/index.ts";
import { checkScreen, countNodes, recordedTree } from "./snapshot-gate.ts";
import type { Renderer } from "./snapshot-gate.ts";

/** The `@fractalio/spec` the snapshots were recorded against (fractal-composer be52e31). */
const SNAPSHOT_SPEC = "2.3.2";

const root = join(import.meta.dirname, "..");
const spec = join(root, "node_modules", "@fractalio", "spec");
const suite = join(spec, "conformance", "1.0");
const snapshots = join(import.meta.dirname, "render-snapshots");

const screens = [join(suite, "screens"), join(suite, "layout", "probes")].flatMap((dir) =>
  readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => ({ name: file.slice(0, -".json".length), file: join(dir, file) })),
);

const screenOf = (file: string): unknown => (JSON.parse(readFileSync(file, "utf8")) as { data: unknown }).data;

const rendererOf = (registry: BlockRegistry): Renderer => ({
  has: (type) => registry.has(type),
  render: (block, context: RenderContext) => renderBlock(block, context, registry),
});

describe("render snapshots", () => {
  it(`were recorded against @fractalio/spec ${SNAPSHOT_SPEC}`, () => {
    const { version } = JSON.parse(readFileSync(join(spec, "package.json"), "utf8")) as { version: string };
    expect(version, "re-record the snapshots in fractal-composer for the new spec before bumping it").toBe(SNAPSHOT_SPEC);
  });

  it("cover every screen and probe of the suite, and no other", () => {
    const recorded = readdirSync(snapshots).filter((file) => file.endsWith(".json.gz")).map((file) => file.slice(0, -".json.gz".length));
    expect(recorded.sort()).toEqual(screens.map((screen) => screen.name).sort());
    expect(screens).toHaveLength(48);
  });

  it.each(screens)("$name: every registered block renders as the composer recorded it", ({ name, file }) => {
    const recorded = recordedTree(join(snapshots, `${name}.json.gz`));
    const result = checkScreen(name, screenOf(file), recorded, rendererOf(defaultRegistry));
    expect(result.unresolved).toEqual([]);
    expect(result.nodes).toBe(countNodes(recorded));
    expect(result.mismatches).toEqual([]);
  });
});

describe("the built-in registry", () => {
  /** The block types that have moved from the composer so far, in the order they moved. */
  const MIGRATED = ["divider", "spacer", "text", "icon", "image", "icon_button", "check_box"];

  it("renders the block types that have moved", () => {
    expect(defaultRegistry.types()).toEqual(MIGRATED);
  });

  it("has each of them checked against the recorded screens", () => {
    const checked: Record<string, number> = {};
    for (const { name, file } of screens) {
      const result = checkScreen(name, screenOf(file), recordedTree(join(snapshots, `${name}.json.gz`)), rendererOf(defaultRegistry));
      for (const [type, count] of Object.entries(result.checked)) checked[type] = (checked[type] ?? 0) + count;
    }
    for (const type of MIGRATED) expect(checked[type], type).toBeGreaterThan(0);
  });
});

describe("the gate", () => {
  const screen = screens.find((entry) => entry.name === "alert");

  it("compares every node of a rendered type and names the block that differs", () => {
    if (screen === undefined) throw new Error("alert is missing from the suite");
    const recorded = recordedTree(join(snapshots, `${screen.name}.json.gz`));
    const wrong = BlockRegistry.of({ type: "text", render: () => ({ kind: "box", style: {}, children: [] }) });
    const result = checkScreen(screen.name, screenOf(screen.file), recorded, rendererOf(wrong));
    expect(result.checked.text).toBeGreaterThan(0);
    expect(result.mismatches).toHaveLength(result.checked.text ?? 0);
    expect(result.mismatches[0]).toMatch(/^alert block \S+ \(text\): /);
  });
});

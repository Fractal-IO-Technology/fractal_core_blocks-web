/**
 * The layout a parent reads from its children comes from each block's strategy (`BlockLayout`),
 * asked through the registry's `Layout`: a block type of your own can declare it, and the layout
 * kernel (`src/domain/layout/`) keeps no knowledge of any block type.
 */
import { describe, expect, it } from "vitest";
import { ROOT_CONTEXT, defaultRegistry, renderBlock } from "../src/index.ts";
import type { BlockData, BlockRenderer, BoxPart, Fill, Layout, RenderContext } from "../src/index.ts";

declare global {
  interface ImportMeta {
    /** Vite's glob import, which Vitest resolves at transform time. */
    glob(pattern: string, options: { query: "?raw"; import: "default"; eager: true }): Record<string, string>;
  }
}

const leaf: BoxPart = { kind: "box", style: {}, children: [] };
const received: { type: string; data: BlockData; context: RenderContext; fill: Fill; layout: Layout }[] = [];
const recording = (type: string, layout?: BlockRenderer["layout"]): BlockRenderer => ({
  type,
  ...(layout === undefined ? {} : { layout }),
  render: (data, context, fill, own) => {
    received.push({ type, data, context, fill, layout: own });
    return leaf;
  },
});

/** `gauge` declares a fill (greedy across a column, as a horizontal `divider` is); `badge` declares nothing. */
const registry = defaultRegistry.with(recording("gauge", { fill: () => ({ w: true, h: false }) })).with(recording("badge"));

const column = (child: unknown) => ({ type: "column", data: { main_axis_size: "min", children: [child] } });
const row = (child: unknown) => ({ type: "row", data: { main_axis_size: "min", children: [{ type: "flexible", data: { child } }, { type: "text", data: { text: "a" } }] } });
const gauge = { type: "gauge", data: { level: 3 } };
const badge = { type: "badge", data: {} };
const divider = { type: "divider", data: {} };
const text = { type: "text", data: { text: "a" } };

describe("a block type of your own declares its layout", () => {
  it("is greedy where its layout says so", () => {
    expect(registry.layout.fillOf(gauge, "v")).toEqual({ w: true, h: false });
    expect(registry.layout.mainFill(gauge, "h")).toBe(true);
  });

  it("makes a column greedy across, as a built-in greedy block does", () => {
    const withGauge = renderBlock(column(gauge), ROOT_CONTEXT, registry);
    expect(withGauge).toEqual(renderBlock(column(divider), ROOT_CONTEXT, registry));
    expect(withGauge).not.toEqual(renderBlock(column(text), ROOT_CONTEXT, registry));
  });

  it("fills the share of a loose flexible in a row, as a built-in greedy block does", () => {
    const withGauge = renderBlock(row(gauge), ROOT_CONTEXT, registry);
    expect(withGauge).toEqual(renderBlock(row(divider), ROOT_CONTEXT, registry));
    expect(withGauge).not.toEqual(renderBlock(row(text), ROOT_CONTEXT, registry));
  });

  it("is drawn with its raw data, its fill and the registry's layout", () => {
    renderBlock(gauge, { axis: "v" }, registry);
    expect(received.at(-1)).toEqual({ type: "gauge", data: { level: 3 }, context: { axis: "v" }, fill: { w: true, h: false }, layout: registry.layout });
  });
});

describe("a block type without a layout", () => {
  it("gets the default: never greedy, no fixed length, a baseline, no scroll, no pin input, not a flex child", () => {
    const { layout } = registry;
    expect(layout.fillOf(badge, "v", true)).toEqual({ w: false, h: false });
    expect(layout.fixedMain(badge, "h")).toBeUndefined();
    expect(layout.hasNoBaseline(badge)).toBe(false);
    expect(layout.scrollsAlong(badge, "w")).toBe(false);
    expect(layout.holdsPinInput(badge)).toBe(false);
    expect(layout.isFlex(badge)).toBe(false);
    expect(layout.packs(badge, "h")).toBe(false);
    expect(layout.hugs("badge")).toBe(false);
  });

  it("leaves a column hugging, as a built-in block that never fills does", () => {
    expect(renderBlock(column(badge), ROOT_CONTEXT, registry)).toEqual(renderBlock(column(text), ROOT_CONTEXT, registry));
    renderBlock(badge, ROOT_CONTEXT, registry);
    expect(received.at(-1)?.fill).toEqual({ w: false, h: false });
  });

  it("is never greedy when it is not a block at all", () => {
    expect(registry.layout.fillOf(null, "v")).toEqual({ w: false, h: false });
    expect(registry.layout.fillOf({ type: "chart", data: {} }, "h", true)).toEqual({ w: false, h: false });
  });
});

describe("the layout of a registry", () => {
  it("is built once per registry", () => {
    expect(registry.layout).toBe(registry.layout);
    expect(defaultRegistry.layout).not.toBe(registry.layout);
  });

  it("makes the built-in hugging blocks size themselves from their child", () => {
    expect(defaultRegistry.types().filter((type) => defaultRegistry.layout.hugs(type))).toEqual(["column", "row", "padding", "expanded", "flexible", "container", "card"]);
  });
});

describe("the layout kernel", () => {
  const sources = import.meta.glob("../src/domain/layout/*.ts", { query: "?raw", import: "default", eager: true });
  const types = defaultRegistry.types();
  const escape = (type: string) => type.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  it("reads every file of the kernel", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    expect(types).toHaveLength(27);
  });

  it.each(Object.entries(sources))("%s compares against no block type", (_file, source) => {
    const named = types.filter((type) => {
      const literal = `"${escape(type)}"`;
      return [
        new RegExp(`case\\s+${literal}`),
        new RegExp(`\\btype\\s*[!=]==?\\s*${literal}`),
        new RegExp(`${literal}\\s*[!=]==?\\s*[\\w.?]*\\btype\\b`),
        new RegExp(`new Set\\(\\[[^\\]]*${literal}`),
      ].some((pattern) => pattern.test(source));
    });
    expect(named).toEqual([]);
  });
});

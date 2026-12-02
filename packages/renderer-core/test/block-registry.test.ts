import { describe, expect, it } from "vitest";
import { BlockRegistry, ROOT_CONTEXT, defaultRegistry, renderBlock } from "../src/index.ts";
import type { BlockRenderer } from "../src/index.ts";

const renderer = (type: string): BlockRenderer => ({ type, render: () => ({ kind: "box", style: {}, children: [] }) });

describe("BlockRegistry", () => {
  it("finds a renderer by its block type", () => {
    const divider = renderer("divider");
    const registry = BlockRegistry.of(divider, renderer("text"));
    expect(registry.get("divider")).toBe(divider);
    expect(registry.has("text")).toBe(true);
    expect(registry.types()).toEqual(["divider", "text"]);
  });

  it("has no renderer for an unknown type", () => {
    const registry = BlockRegistry.of(renderer("divider"));
    expect(registry.get("chart")).toBeUndefined();
    expect(registry.has("chart")).toBe(false);
  });

  it("is open: `with` adds a renderer to a new registry and leaves the original as it was", () => {
    const base = BlockRegistry.of(renderer("divider"));
    const extended = base.with(renderer("chart"));
    expect(extended.types()).toEqual(["divider", "chart"]);
    expect(base.types()).toEqual(["divider"]);
  });

  it("renders a block type of your own added to the default registry (the README example)", () => {
    const registry = defaultRegistry.with({
      type: "badge",
      render: (data) => ({ kind: "box", style: { padding: 4 }, children: [{ kind: "text", style: {}, runs: [{ text: String(data.label) }] }] }),
    });
    expect(renderBlock({ type: "badge", data: { label: "New" } }, ROOT_CONTEXT, registry)).toEqual({
      kind: "box",
      style: { padding: 4 },
      children: [{ kind: "text", style: {}, runs: [{ text: "New" }] }],
    });
  });

  it("rejects a second renderer for the same type", () => {
    expect(() => BlockRegistry.of(renderer("divider"), renderer("divider"))).toThrow('A renderer for block type "divider" is already registered.');
    expect(() => BlockRegistry.of(renderer("text")).with(renderer("text"))).toThrow('A renderer for block type "text" is already registered.');
  });
});

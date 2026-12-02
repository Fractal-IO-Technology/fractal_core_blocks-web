import { describe, expect, it } from "vitest";
import { BlockRegistry, ROOT_CONTEXT, renderBlock } from "../src/index.ts";
import type { BlockData, BoxPart, RenderContext } from "../src/index.ts";

describe("renderBlock", () => {
  const calls: { data: BlockData; context: RenderContext }[] = [];
  const part: BoxPart = { kind: "box", style: { flex: "0 1 auto" }, children: [] };
  const registry = BlockRegistry.of({
    type: "divider",
    render: (data, context) => {
      calls.push({ data, context });
      return part;
    },
  });

  it("renders a block with the strategy of its type, passing its data and the context", () => {
    const context: RenderContext = { axis: "h", hugW: true };
    expect(renderBlock({ type: "divider", data: { thickness: 2 } }, context, registry)).toBe(part);
    expect(calls.at(-1)).toEqual({ data: { thickness: 2 }, context });
  });

  it("gives a block without data an empty object", () => {
    renderBlock({ type: "divider" }, ROOT_CONTEXT, registry);
    expect(calls.at(-1)?.data).toEqual({});
  });

  it("renders nothing for a type without a strategy", () => {
    expect(renderBlock({ type: "chart", data: {} }, ROOT_CONTEXT, registry)).toBeNull();
  });

  it.each([null, "divider", 3, [], {}, { type: 7 }, { type: "" }])("renders nothing for %j, which is not a block", (block) => {
    expect(renderBlock(block, ROOT_CONTEXT, registry)).toBeNull();
  });

  it("starts a screen in a vertical stack", () => {
    expect(ROOT_CONTEXT).toEqual({ axis: "v" });
  });
});

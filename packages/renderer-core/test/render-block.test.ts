import { describe, expect, it } from "vitest";
import { BlockRegistry, ROOT_CONTEXT, defaultRegistry, renderBlock } from "../src/index.ts";
import type { BlockData, BoxPart, Fill, RenderContext } from "../src/index.ts";

describe("renderBlock", () => {
  const calls: { data: BlockData; context: RenderContext; fill: Fill }[] = [];
  const part: BoxPart = { kind: "box", style: { flex: "0 1 auto" }, children: [] };
  // A built-in type keeps its built-in layout, which computes the fill `renderBlock` hands the renderer.
  const recording = (type: string, result: BoxPart | null = part) => ({
    ...defaultRegistry.get(type),
    type,
    render: (data: BlockData, context: RenderContext, fill: Fill) => {
      calls.push({ data, context, fill });
      return result;
    },
  });
  const registry = BlockRegistry.of(recording("divider"), recording("text"), recording("container"), recording("expanded"), recording("chart"));

  it("renders a block with the strategy of its type, passing its data, the context and its fill", () => {
    const context: RenderContext = { axis: "h", hugW: true };
    expect(renderBlock({ type: "divider", data: { thickness: 2 } }, context, registry)).toBe(part);
    expect(calls.at(-1)).toEqual({ data: { thickness: 2 }, context, fill: { w: true, h: false } });
  });

  it("gives a block without data an empty object", () => {
    renderBlock({ type: "divider" }, ROOT_CONTEXT, registry);
    expect(calls.at(-1)?.data).toEqual({});
  });

  it("decodes the data the way iOS does: a key of the wrong JSON type empties it", () => {
    renderBlock({ type: "container", data: { size: "big", color: { color: "#FF0000" } } }, ROOT_CONTEXT, registry);
    expect(calls.at(-1)).toMatchObject({ data: {}, fill: { w: true, h: true } });
  });

  it("computes the fill from the block as a direct child of a row / column when the context says so", () => {
    const expanded = { type: "expanded", data: { child: { type: "text", data: { text: "a" } } } };
    renderBlock(expanded, { axis: "h" }, registry);
    expect(calls.at(-1)?.fill).toEqual({ w: false, h: false });
    renderBlock(expanded, { axis: "h", flexChild: true }, registry);
    expect(calls.at(-1)?.fill).toEqual({ w: true, h: false });
  });

  it("applies the slot defaults a list row gives the block", () => {
    renderBlock({ type: "text", data: { text: "a" } }, { axis: "v", slotDefaults: { text: { font_size: 15 } } }, registry);
    expect(calls.at(-1)?.data).toEqual({ text: "a", style: { font_size: 15 } });
  });

  it("renders nothing for a type without a strategy", () => {
    expect(renderBlock({ type: "image", data: {} }, ROOT_CONTEXT, registry)).toBeNull();
    expect(renderBlock({ type: "badge", data: {} }, ROOT_CONTEXT, registry)).toBeNull();
  });

  it("renders nothing when the strategy draws nothing", () => {
    expect(renderBlock({ type: "image", data: {} }, ROOT_CONTEXT, BlockRegistry.of(recording("image", null)))).toBeNull();
  });

  it.each([null, "divider", 3, [], {}, { type: 7 }, { type: "" }])("renders nothing for %j, which is not a block", (block) => {
    expect(renderBlock(block, ROOT_CONTEXT, registry)).toBeNull();
  });

  it("renders a block type of your own with its raw data, no fill and the same post-processing", () => {
    const own = { type: "chart", data: { size: "big" } };
    expect(renderBlock(own, { axis: "v", rigid: true, noBaseline: true }, registry)).toEqual({ kind: "box", style: { flex: "0 0 auto", alignSelf: "flex-start" }, children: [] });
    expect(calls.at(-1)).toEqual({ data: { size: "big" }, context: { axis: "v", rigid: true, noBaseline: true }, fill: { w: false, h: false } });
  });

  describe("post-processes the part with the context, in the composer's order", () => {
    const sized: BoxPart = { kind: "box", style: { flex: "0 1 auto", width: 40, minWidth: 10, maxWidth: 80, height: 20 }, children: [] };
    const render = (context: RenderContext) => renderBlock({ type: "text", data: { text: "a" } }, context, BlockRegistry.of({ type: "text", render: () => sized }));

    it("returns the part as it is without any placement flag", () => {
      expect(render({ axis: "v", hugW: true })).toBe(sized);
    });

    it("fills the parent's content box on a tight axis", () => {
      expect(JSON.stringify(render({ axis: "v", tightW: true })?.style)).toBe('{"flex":"0 1 auto","width":"100%","height":20}');
      expect(JSON.stringify(render({ axis: "h", tightW: true })?.style)).toBe('{"flex":"1 1 0px","minWidth":0,"height":20}');
    });

    it("stretches across to the parent's extent, its own length becoming the minimum", () => {
      expect(JSON.stringify(render({ axis: "v", stretchCross: true })?.style)).toBe('{"flex":"0 1 auto","minWidth":40,"height":20,"alignSelf":"stretch"}');
    });

    it("caps the maximum and minimum", () => {
      expect(JSON.stringify(render({ axis: "v", capW: 30, capH: "50%" })?.style)).toBe('{"flex":"0 1 auto","width":40,"minWidth":10,"maxWidth":30,"height":20,"maxHeight":"50%"}');
    });

    it("leaves a block without a baseline out of baseline alignment", () => {
      expect(render({ axis: "h", noBaseline: true })?.style.alignSelf).toBe("flex-start");
    });

    it("keeps a rigid block from shrinking", () => {
      expect(render({ axis: "h", rigid: true })?.style.flex).toBe("0 0 auto");
    });

    it("chains them: tight, stretch, caps, baseline, rigid", () => {
      expect(JSON.stringify(render({ axis: "v", tightW: true, stretchCross: true, capW: 30, noBaseline: true, rigid: true })?.style)).toBe(
        '{"flex":"0 0 auto","height":20,"minWidth":"min(100%, 30px)","alignSelf":"flex-start","maxWidth":30}',
      );
    });
  });

  it("starts a screen in a vertical stack", () => {
    expect(ROOT_CONTEXT).toEqual({ axis: "v" });
  });
});

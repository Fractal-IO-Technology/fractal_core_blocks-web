import { describe, expect, it } from "vitest";
import type { BoxPart, SlotPart, TextPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

const icon = { type: "icon", data: { system_name: "star" } };
const button = (text: string) => ({ type: "text_button", data: { text } });
const all = (constant: number) => [{ anchor: "all", constant }];

/** The banner's boxes: frame → surface (the Material) → column → [row, bar below?, divider?]. */
const parts = (data: Record<string, unknown> = {}) => {
  const frame = render("alert_banner", data);
  const surface = only(frame) as BoxPart;
  const column = only(surface) as BoxPart;
  const row = column.children[0] as BoxPart;
  return { frame, surface, column, row };
};
/** The content box: the row's child after the leading wrapper, if any. */
const contentBox = (data: Record<string, unknown>): BoxPart => parts(data).row.children[data.leading === undefined ? 0 : 1] as BoxPart;

describe("alert_banner", () => {
  it("fills a bounded width and is 0 wide on an unbounded one, the margin as padding", () => {
    expect(parts().frame.style).toMatchObject({ flex: "0 1 auto", width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", paddingBottom: 0 });
    expect(render("alert_banner", {}, { axis: "v", hugW: true }).style.width).toBe(0);
    expect(parts({ elevation: 3 }).frame.style.paddingBottom).toBe(10);
    expect(parts({ elevation: 3, margin: all(4) }).frame.style).toMatchObject({ paddingTop: 4, paddingBottom: 4, paddingInlineStart: 4 });
    expect(parts({ margin: all(-4) }).frame.style.paddingTop).toBe(0);
  });

  it("paints the surface #F7F2FA with a divider at elevation 0, and a shadow and the surface tint at its opacity above it", () => {
    const flat = parts();
    expect(flat.surface.style).toMatchObject({ flex: "1 1 auto", backgroundColor: "rgb(247, 242, 250)" });
    expect(flat.surface.style.boxShadow).toBeUndefined();
    expect((flat.column.children.at(-1) as BoxPart).style).toMatchObject({ position: "absolute", height: 1, backgroundColor: "rgb(202, 196, 208)" });
    expect((parts({ divider_color: { color: "#00838F" } }).column.children.at(-1) as BoxPart).style.backgroundColor).toBe("rgb(0, 131, 143)");
    const raised = parts({ elevation: 3 });
    expect(raised.surface.style.boxShadow).toBeTypeOf("string");
    expect(raised.column.children).toHaveLength(1);
    // Elevation 4 lies between the M3 levels 3 (8%) and 6 (11%): a 9% tint overlay.
    expect(parts({ elevation: 4, surface_tint_color: { color: "#6750A4" } }).surface.style.backgroundImage).toBe("linear-gradient(rgba(103, 80, 164, 0.09), rgba(103, 80, 164, 0.09))");
    expect(parts({ elevation: 4 }).surface.style.backgroundImage).toBeUndefined();
    expect(parts({ elevation: 0, surface_tint_color: { color: "#6750A4" } }).surface.style.backgroundImage).toBeUndefined();
  });

  it("writes regular_text then emphasized_text in w600 as one paragraph in bodyMedium", () => {
    const paragraph = only(contentBox({ regular_text: "Heads up ", emphasized_text: "Important" })) as TextPart;
    expect(paragraph).toMatchObject({ kind: "text", style: { fontSize: 14, textAlign: "start", overflowWrap: "break-word", maxWidth: "100%" } });
    expect(paragraph.runs.map((run) => run.text)).toEqual(["Heads up ", "Important"]);
    expect(paragraph.runs[1]?.style).toMatchObject({ fontWeight: 600 });
    expect(contentBox({}).children).toEqual([]);
    expect(contentBox({ regular_text: "", emphasized_text: "" }).children).toEqual([]);
    const styled = only(contentBox({ regular_text: "Styled", content_text_style: { font_size: 18 } })) as TextPart;
    expect(styled.style.fontSize).toBe(18);
  });

  it("puts a content block in a tight-width slot with content_text_style as the text default", () => {
    const content = only(contentBox({ content: { type: "text", data: { text: "C" } }, regular_text: "ignored", content_text_style: { line_height: 22 } })) as SlotPart;
    expect(content).toMatchObject({ kind: "slot", key: "content", context: { axis: "v", tightW: true, hugH: true } });
    const defaults = content.context.slotDefaults?.text as Record<string, unknown>;
    expect(defaults).toMatchObject({ font_size: 14, line_height: 22 });
    expect(defaults).not.toHaveProperty("height");
  });

  it("pads the row start 16 top 2 in the single-row layout, else 16 / 24 / 16 / 4, or padding", () => {
    expect(parts().row.style).toMatchObject({ paddingTop: 2, paddingBottom: 0, paddingInlineStart: 16, paddingInlineEnd: 0, alignItems: "center" });
    expect(parts({ actions: [button("A"), button("B")] }).row.style).toMatchObject({ paddingTop: 24, paddingBottom: 4, paddingInlineStart: 16, paddingInlineEnd: 16 });
    expect(parts({ padding: all(10) }).row.style).toMatchObject({ paddingTop: 10, paddingInlineEnd: 10 });
  });

  it("wraps a leading in leading_padding, default end 16", () => {
    const wrapper = parts({ leading: icon }).row.children[0] as BoxPart;
    expect(wrapper.style).toMatchObject({ flex: "0 0 auto", paddingInlineEnd: 16, paddingTop: 0 });
    expect(only(wrapper)).toMatchObject({ kind: "slot", key: "leading", context: { axis: "v", hugW: true, hugH: true } });
    expect((parts({ leading: icon, leading_padding: all(4) }).row.children[0] as BoxPart).style.paddingInlineEnd).toBe(4);
  });

  it("puts one action at the end of the row, at least 52 tall, unbounded", () => {
    const { row, column } = parts({ actions: [button("OK")] });
    const bar = row.children.at(-1) as BoxPart;
    expect(bar.style).toMatchObject({ flex: "0 0 auto", minHeight: 52, paddingInlineStart: 8, justifyContent: "flex-end" });
    expect(only(only(bar) as BoxPart)).toMatchObject({ kind: "slot", key: "actions", index: 0, context: { axis: "h", hugW: true, hugH: true } });
    expect(column.children).toHaveLength(2);
    expect(((parts({ actions: [button("OK")], min_action_bar_height: 70 }).row.children.at(-1) as BoxPart).style.minHeight)).toBe(70);
  });

  it("stacks several actions, or one with force_actions_below, in an overflow bar under the row", () => {
    const { row, column } = parts({ actions: [button("A"), button("B")], overflow_alignment: "start" });
    expect(row.children).toHaveLength(1);
    const bar = column.children[1] as BoxPart;
    expect(bar.style).toMatchObject({ minHeight: 52, justifyContent: "safe flex-end", containerType: "inline-size", overflowX: "clip" });
    const overflow = only(bar) as BoxPart;
    expect(overflow.style).toMatchObject({ flexWrap: "wrap", columnGap: 8, rowGap: 0, width: "max-content" });
    expect(overflow.children).toHaveLength(2);
    const item = overflow.children[1] as BoxPart;
    expect(item.style.flexBasis).toBe("calc((100% - 100cqw) * 100000)");
    const placed = only(item) as BoxPart;
    expect(placed.style.justifyContent).toBe("flex-start");
    expect(only(placed)).toMatchObject({ kind: "slot", key: "actions", index: 1, context: { capW: "100cqw" } });
    expect(parts({ actions: [button("A")], force_actions_below: true }).column.children[1]).toMatchObject({ style: { containerType: "inline-size" } });
    expect(parts({ actions: [], force_actions_below: true }).row.style.paddingTop).toBe(2);
  });
});

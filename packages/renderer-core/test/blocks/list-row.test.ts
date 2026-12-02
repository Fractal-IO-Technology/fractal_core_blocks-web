import { describe, expect, it } from "vitest";
import type { BoxPart, RenderContext, SlotPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

const title = { type: "text", data: { text: "Title" } };
const subtitle = { type: "text", data: { text: "Subtitle" } };
const icon = { type: "icon", data: { system_name: "star" } };
const sized = (width: number, height: number) => ({ type: "container", data: { size: { width, height } } });
const tap = [{ event_type: "on_tap", event_id: "row_tap" }];
const color = (hex: string) => ({ color: hex });

/** The row's boxes: the frame's last child is the inner box, whose first child is the front lane. */
const parts = (frame: BoxPart): { inner: BoxPart; front: BoxPart; trailing: BoxPart | undefined } => {
  const inner = frame.children.at(-1) as BoxPart;
  const [front, trailing] = inner.children as [BoxPart, BoxPart | undefined];
  return { inner, front, trailing };
};
/** The title area: the front lane's child after the leading wrapper, if any. */
const area = (frame: BoxPart, leading = false): BoxPart => parts(frame).front.children[leading ? 1 : 0] as BoxPart;
/** The slot inside a leading / trailing wrapper (wrapper → slot box → slot). */
const sideSlot = (wrapper: BoxPart): SlotPart => only(only(wrapper) as BoxPart) as SlotPart;

describe("list_row", () => {
  it("fills a bounded width and is 0 wide on an unbounded one", () => {
    expect(render("list_row", { title_block: title }).style).toMatchObject({ width: "100%", position: "relative", isolation: "isolate", flexDirection: "column" });
    const hugging: RenderContext = { axis: "v", hugW: true };
    expect(render("list_row", { title_block: title }, hugging).style.width).toBe(0);
  });

  it("pads the slots by start 16 and end 24 in an inline-size container at least 56 tall for one line", () => {
    const { inner } = parts(render("list_row", { title_block: title }));
    expect(inner.style).toMatchObject({ containerType: "inline-size", paddingTop: 0, paddingBottom: 0, paddingInlineStart: 16, paddingInlineEnd: 24, minHeight: 56 });
    const padded = parts(render("list_row", { title_block: title, content_padding: [{ anchor: "all", constant: 10 }] })).inner;
    expect(padded.style).toMatchObject({ paddingTop: 10, paddingInlineEnd: 10, minHeight: 76 });
  });

  it("centers a lone title with min_vertical_padding around it, in a tight width", () => {
    const titleArea = area(render("list_row", { title_block: title }));
    expect(titleArea.style).toMatchObject({ alignSelf: "center", paddingTop: 8, paddingBottom: 8, flex: "1 1 0px" });
    expect(only(titleArea)).toMatchObject({ kind: "slot", key: "title_block", context: { axis: "v", tightW: true, hugH: true } });
  });

  it("sets the height target by line count, dense and visual_density, or min_tile_height", () => {
    const minHeight = (data: Record<string, unknown>) => parts(render("list_row", { title_block: title, ...data })).inner.style.minHeight;
    expect(minHeight({})).toBe(56);
    expect(minHeight({ dense: true })).toBe(48);
    expect(minHeight({ visual_density: "compact" })).toBe(48);
    expect(minHeight({ visual_density: "comfortable" })).toBe(52);
    expect(minHeight({ min_tile_height: 100 })).toBe(100);
    const sizedPair = { title_block: sized(100, 20), subtitle_block: sized(100, 20) };
    expect(parts(render("list_row", sizedPair)).inner.style.height).toBe(72);
    expect(parts(render("list_row", { ...sizedPair, is_three_line: true })).inner.style.height).toBe(88);
    expect(parts(render("list_row", { ...sizedPair, dense: true })).inner.style.height).toBe(64);
  });

  it("puts a two-line title and subtitle at Flutter's baselines less their estimated ones", () => {
    const lines = area(render("list_row", { title_block: sized(100, 20), subtitle_block: sized(100, 20) }));
    expect(lines.style).toMatchObject({ alignSelf: "stretch", position: "relative" });
    const [titleLine, subtitleLine] = lines.children as [BoxPart, BoxPart];
    // Baselines 32 / 52, each box's bottom its baseline: tops at 12 and 32.
    expect(titleLine.style).toMatchObject({ position: "absolute", top: 12, insetInline: 0 });
    expect(subtitleLine.style).toMatchObject({ position: "absolute", top: 32, insetInline: 0 });
    expect(only(subtitleLine)).toMatchObject({ kind: "slot", key: "subtitle_block" });
  });

  it("stacks title and subtitle from min_vertical_padding when they do not fit the target", () => {
    const frame = render("list_row", { title_block: sized(100, 60), subtitle_block: sized(100, 60) });
    const stacked = area(frame);
    expect(stacked.style).toMatchObject({ alignSelf: "flex-start", paddingTop: 8, paddingBottom: 8 });
    expect(stacked.children.map((part) => (part as SlotPart).key)).toEqual(["title_block", "subtitle_block"]);
    expect(parts(frame).inner.style.height).toBeUndefined();
    expect(parts(frame).inner.style.minHeight).toBeUndefined();
  });

  it("wraps a leading and a trailing in 0-tall boxes, loose up to the inner width and capped at 56 tall", () => {
    const frame = render("list_row", { start_block: icon, title_block: title, end_block: icon });
    const { front, trailing } = parts(frame);
    const leading = front.children[0] as BoxPart;
    expect(leading.style).toMatchObject({ height: 0, alignItems: "flex-start", minWidth: 24, marginInlineEnd: 16 });
    expect(trailing?.style).toMatchObject({ height: 0, alignItems: "flex-end", minWidth: 16 });
    expect(front.children.at(-1)).toMatchObject({ kind: "box", style: { flex: "0 0 auto", width: 16 } });
    expect(sideSlot(leading)).toMatchObject({ key: "start_block", context: { hugW: true, capW: "100cqw", hugH: true, capH: 56 } });
    const dense = parts(render("list_row", { start_block: icon, title_block: title, dense: true, visual_density: "compact" })).front.children[0] as BoxPart;
    expect(sideSlot(dense).context.capH).toBe(40);
    expect(dense.style.marginInlineEnd).toBe(12);
  });

  it("places a leading and a trailing by title_alignment", () => {
    const leading = (data: Record<string, unknown>) => parts(render("list_row", { start_block: icon, title_block: title, ...data })).front.children[0] as BoxPart;
    const centered = leading({});
    expect(centered.style.alignSelf).toBe("center");
    expect((only(centered) as BoxPart).style.transform).toBe("translateY(-50%)");
    const threeLine = leading({ subtitle_block: subtitle, is_three_line: true });
    expect(threeLine.style.alignSelf).toBe("flex-start");
    expect((only(threeLine) as BoxPart).style.marginTop).toBe(8);
    const bottom = leading({ title_alignment: "bottom" });
    expect(bottom.style.alignSelf).toBe("flex-end");
    expect((only(bottom) as BoxPart).style.transform).toBe("translateY(calc(-100% - 8px))");
    // title_height: a leading of known height (40) sits (56 - 40) / 2 = 8 from the top.
    expect((only(leading({ start_block: sized(20, 40), title_alignment: "title_height" })) as BoxPart).style.marginTop).toBe(8);
    expect((only(leading({ content_alignment: "top" })) as BoxPart).style.marginTop).toBe(8);
  });

  it("gives a *_dimension slot box its constants and the block a loose fit inside", () => {
    const leading = parts(render("list_row", { start_block: icon, start_dimension: { max_width: { constant: 40 }, max_height: { constant: 80 } }, title_block: title })).front
      .children[0] as BoxPart;
    const slotBox = only(leading) as BoxPart;
    expect(slotBox.style).toMatchObject({ width: 40, maxWidth: "100cqw", height: 56, alignItems: "center", justifyContent: "center" });
    expect(only(slotBox)).toMatchObject({ context: { capW: "100%", capH: "100%" } });
    const titleBox = only(area(render("list_row", { title_block: title, title_dimension: { max_width: { constant: 120, alignment: "center_end" } } }))) as BoxPart;
    expect(titleBox.style).toMatchObject({ width: 120, maxWidth: "100%", alignItems: "flex-end" });
    expect(only(titleBox)).toMatchObject({ context: { hugH: true, capW: "100%" } });
  });

  it("gives slot blocks the tile's text style and icon color: enabled, selected, then disabled", () => {
    const defaults = (data: Record<string, unknown>) => (only(area(render("list_row", { title_block: title, ...data }))) as SlotPart).context.slotDefaults;
    expect(defaults({})).toEqual({ text: { font_size: 16, font_weight: "regular", letter_spacing: 0.5, height: 1.5, foreground_color: color("#1D1B20") }, icon: color("#49454F") });
    expect(defaults({ dense: true })?.text.font_size).toBe(13);
    expect(defaults({ text_color: color("#00FF00"), icon_color: color("#0000FF") })).toMatchObject({ text: { foreground_color: color("#00FF00") }, icon: color("#0000FF") });
    expect(defaults({ is_selected: true, text_color: color("#00FF00") })).toMatchObject({ text: { foreground_color: color("#6750A4") }, icon: color("#6750A4") });
    expect(defaults({ is_selected: true, selected_color: color("#FF0000") })?.icon).toEqual(color("#FF0000"));
    const disabled = { color: "#000000", alpha: 0.38 };
    expect(defaults({ is_enabled: false, is_selected: true })).toMatchObject({ text: { foreground_color: disabled }, icon: disabled });
    const side = sideSlot(parts(render("list_row", { title_block: title, end_block: icon })).trailing as BoxPart);
    expect(side.context.slotDefaults?.text).toMatchObject({ font_size: 11, font_weight: "medium", height: 1.45 });
  });

  it("paints tile_color, or selected_tile_color while selected, in the shape", () => {
    expect(render("list_row", { title_block: title, tile_color: color("#EEEEEE") }).style.backgroundColor).toBe("rgb(238, 238, 238)");
    const selected = { title_block: title, tile_color: color("#EEEEEE"), selected_tile_color: color("#DDDDDD") };
    expect(render("list_row", { ...selected, is_selected: true }).style.backgroundColor).toBe("rgb(221, 221, 221)");
    expect(render("list_row", { title_block: title, corner_radius: 12 }).style).toMatchObject({ borderStartStartRadius: 12, borderEndEndRadius: 12 });
    const circle = render("list_row", { title_block: title, shape: "circle", tile_color: color("#EEEEEE") });
    expect(circle.style.backgroundColor).toBeUndefined();
    // A disc layer behind the slots, holding the disc.
    expect(circle.children[0]).toMatchObject({ kind: "box", style: { position: "absolute", zIndex: -1 } });
    expect(only(circle.children[0] as BoxPart)).toMatchObject({ kind: "box", style: { backgroundColor: "rgb(238, 238, 238)" } });
  });

  it("is a button pressed and hovered as one group with an on_tap, with pressed and hover layers in its shape", () => {
    const frame = render("list_row", { title_block: title, events: tap, corner_radius: 10 });
    expect(frame).toMatchObject({ role: "button", pressable: true, searchBar: true });
    const [pressed, hovered] = frame.children as [BoxPart, BoxPart];
    expect(pressed).toMatchObject({ stateLayer: true, barLayer: "pressed", style: { opacity: 0, zIndex: -1, borderStartStartRadius: 10, backgroundColor: "rgba(188, 188, 188, 0.4)" } });
    expect(hovered).toMatchObject({ stateLayer: true, barLayer: "hovered", style: { opacity: 0, backgroundColor: "rgba(0, 0, 0, 0.04)" } });
  });

  it("is a disabled button without layers when disabled, and no button without an on_tap", () => {
    const disabled = render("list_row", { title_block: title, events: tap, is_enabled: false });
    expect(disabled).toMatchObject({ role: "button", ariaDisabled: true });
    expect(disabled.pressable).toBeUndefined();
    expect(disabled.children).toHaveLength(1);
    const plain = render("list_row", { title_block: title });
    expect(plain.role).toBeUndefined();
    expect(plain.pressable).toBeUndefined();
  });
});

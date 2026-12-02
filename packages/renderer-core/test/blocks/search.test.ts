import { describe, expect, it } from "vitest";
import type { BoxPart, RenderContext, RenderPart, SlotPart, TextPart } from "../../src/index.ts";
import { render } from "./render.ts";

const color = (hex: string, alpha?: number) => (alpha === undefined ? { color: hex } : { color: hex, alpha });
const icon = (system_name: string) => ({ type: "icon", data: { system_name } });
const UNBOUNDED: RenderContext = { axis: "h", hugW: true };

/** The bar's children that are not state layers (the items, the text area and the border layer). */
const content = (bar: BoxPart): RenderPart[] => bar.children.filter((part) => part.kind !== "box" || part.stateLayer !== true);
/** The text area box and its line. */
const textArea = (bar: BoxPart): BoxPart => content(bar).find((part) => part.kind === "box" && part.children[0]?.kind === "text") as BoxPart;
const line = (bar: BoxPart): TextPart => textArea(bar).children[0] as TextPart;
const layers = (bar: BoxPart): BoxPart[] => bar.children.filter((part): part is BoxPart => part.kind === "box" && part.stateLayer === true);

describe("search", () => {
  it("fills a bounded width up to 800, at least 56 tall, and is 800 wide under an unbounded width", () => {
    expect(render("search").style).toMatchObject({ width: "100%", maxWidth: 800, minHeight: 56, flexDirection: "row", alignItems: "center" });
    expect(render("search", {}, UNBOUNDED).style).toMatchObject({ width: 800, maxWidth: 800 });
  });

  it("replaces the default constraints whole: no max width under an unbounded parent leaves no text room", () => {
    const loose = render("search", { constraints: {} }, UNBOUNDED);
    expect(loose.style.minHeight).toBeUndefined();
    expect(textArea(loose).style).toMatchObject({ flex: "0 0 auto", width: 0, overflow: "hidden" });
    expect(render("search", { constraints: { min_width: 100 } }, UNBOUNDED).style.minWidth).toBe(100);
    expect(render("search", { constraints: { max_width: 300, max_height: 40 } }).style).toMatchObject({ maxWidth: 300, maxHeight: 40 });
  });

  it("clamps an exact size into the constraints", () => {
    expect(render("search", { size: { width: 200, height: 30 } }).style).toMatchObject({ width: 360, height: 56 });
    expect(render("search", { size: { width: 1000 } }).style.width).toBe(800);
    expect(render("search", { size: { height: 90 } }).style).toMatchObject({ height: 90 });
    expect(render("search", { size: { height: 90 } }).style.minHeight).toBeUndefined();
  });

  it("insets the row and again the text by padding (default horizontal 8), a negative constant counting as 0", () => {
    const bar = render("search");
    expect(bar.style).toMatchObject({ paddingTop: 0, paddingInlineStart: 8, paddingInlineEnd: 8 });
    expect(textArea(bar).style).toMatchObject({ flex: "1 1 0px", paddingInlineStart: 8, paddingInlineEnd: 8 });
    expect(render("search", { padding: [{ anchor: "all", constant: -4 }] }).style).toMatchObject({ paddingTop: 0, paddingInlineStart: 0 });
  });

  it("draws the text in bodyLarge #1D1B20, else the hint (or placeholder) in #49454F, ellipsized, one line", () => {
    const typed = line(render("search", { text: "Query", hint_text: "Search" }));
    expect(typed).toMatchObject({ runs: [{ text: "Query" }], style: { fontSize: 16, letterSpacing: 0.5, lineHeight: "24px", color: "rgb(29, 27, 32)", whiteSpace: "pre" } });
    expect(typed.style.textOverflow).toBeUndefined();
    const hinted = line(render("search", { hint_text: "Search" }));
    expect(hinted).toMatchObject({ runs: [{ text: "Search" }], style: { color: "rgb(73, 69, 79)", textOverflow: "ellipsis" } });
    expect(line(render("search", { placeholder: "Find" })).runs[0]?.text).toBe("Find");
  });

  it("styles the hint by hint_style over style, keeping at least the hint's line height with text", () => {
    const hinted = line(render("search", { hint_text: "Search", style: { foreground_color: color("#FF0000") }, hint_style: { font_size: 14 } }));
    expect(hinted.style).toMatchObject({ fontSize: 14, color: "rgb(73, 69, 79)" });
    expect(line(render("search", { hint_text: "Search", style: { foreground_color: color("#FF0000") } })).style.color).toBe("rgb(255, 0, 0)");
    expect(line(render("search", { text: "Query", hint_style: { font_size: 30 } })).style.minHeight).toBe(45);
  });

  it("gives an editable, enabled line its keyboard from keyboard_type, submit_label and text_capitalization", () => {
    expect(line(render("search", { text: "Q", hint_text: "Search" })).searchInput).toEqual({
      value: "Q",
      placeholder: "Search",
      inputMode: "text",
      enterKeyHint: "done",
      autoCapitalize: "none",
      autoFocus: false,
    });
    const keyboard = line(render("search", { keyboard_type: "email_address", submit_label: "return", text_capitalization: "words", auto_focus: true })).searchInput;
    expect(keyboard).toMatchObject({ inputMode: "email", enterKeyHint: "enter", autoCapitalize: "words", autoFocus: true });
    expect(line(render("search", { keyboard_type: "twitter", submit_label: "continue" })).searchInput).toMatchObject({ inputMode: "text", enterKeyHint: "next" });
  });

  it("names the searchbox by the hint and marks a read-only bar, which takes no keyboard", () => {
    const readOnly = render("search", { hint_text: "Search", is_editable: false });
    expect(readOnly).toMatchObject({ role: "searchbox", ariaLabel: "Search", ariaReadonly: true, pressable: true, searchBar: true });
    expect(line(readOnly).searchInput).toBeUndefined();
    expect(render("search").ariaLabel).toBeUndefined();
  });

  it("dims a disabled bar to 0.38 with no overlays or press target, and a given style without a color to #1D1B20 at 38%", () => {
    const disabled = render("search", { text: "Q", is_enabled: false, style: { font_size: 18 } });
    expect(disabled).toMatchObject({ ariaDisabled: true, style: { opacity: 0.38 } });
    expect(disabled.pressable).toBeUndefined();
    expect(layers(disabled)).toHaveLength(0);
    expect(line(disabled).searchInput).toBeUndefined();
    expect(line(disabled).style.color).toBe("rgba(29, 27, 32, 0.38)");
    expect(line(render("search", { text: "Q", is_enabled: false })).style.color).toBe("rgb(29, 27, 32)");
  });

  it("puts leading and each icon trailing item in a rigid, unbounded row slot with the slot color", () => {
    const bar = render("search", { leading: icon("magnifyingglass"), trailing: [icon("mic"), icon("xmark")] });
    const [leading, , first, second] = content(bar) as [SlotPart, BoxPart, SlotPart, SlotPart];
    expect(leading).toMatchObject({ kind: "slot", key: "leading", context: { axis: "h", hugW: true, rigid: true, slotDefaults: { icon: color("#1D1B20") } } });
    expect(first).toMatchObject({ kind: "slot", key: "trailing", index: 0, context: { slotDefaults: { icon: color("#49454F") } } });
    expect(second).toMatchObject({ key: "trailing", index: 1 });
  });

  it("draws the deprecated icon inline as a leading icon in the slot color, unless leading is set", () => {
    const legacy = content(render("search", { icon: { system_name: "magnifyingglass" } }))[0] as BoxPart;
    expect(legacy.children[0]).toMatchObject({ kind: "icon", name: "magnifyingglass", size: 24, color: "rgb(29, 27, 32)" });
    expect(content(render("search", { icon: { system_name: "magnifyingglass" }, leading: icon("mic") }))[0]).toMatchObject({ kind: "slot", key: "leading" });
  });

  it("paints the fill, the elevation shadow, the tint and the pressed and hovered overlays in a capsule", () => {
    const bar = render("search", { surface_tint_color: color("#6750A4") });
    expect(bar.style).toMatchObject({ borderStartStartRadius: 9999, backgroundColor: "rgb(236, 230, 240)" });
    expect(bar.style.backgroundImage).toContain("rgba(103, 80, 164, 0.11)");
    expect(bar.style.boxShadow).toContain("rgba(0, 0, 0, 0.3)");
    expect(layers(bar).map((layer) => [layer.barLayer, layer.style.backgroundColor, layer.style.opacity])).toEqual([
      ["pressed", "rgba(29, 27, 32, 0.1)", 0],
      ["hovered", "rgba(29, 27, 32, 0.08)", 0],
    ]);
    expect(layers(render("search", { overlay_color: color("#00FF00", 0.2) })).map((layer) => layer.style.backgroundColor)).toEqual(["rgba(0, 255, 0, 0.2)", "rgba(0, 255, 0, 0.2)"]);
    expect(render("search", { elevation: 0 }).style.boxShadow).toBeUndefined();
  });

  it("draws the border in front, a rect by corner_radius, and a circle as a disc behind", () => {
    const bordered = render("search", { border: { color: color("#000000"), width: 2 }, shape: "rect", corner_radius: 12 });
    expect(bordered.style).toMatchObject({ borderStartStartRadius: 12 });
    const front = bordered.children.at(-1) as BoxPart;
    expect(front.style).toMatchObject({ position: "absolute", inset: 0, borderStartStartRadius: 12 });
    expect(front.style.zIndex).toBeUndefined();
    expect(front.style.boxShadow).toContain("rgb(0, 0, 0)");
    const circle = render("search", { shape: "circle" });
    expect(circle.style.backgroundColor).toBeUndefined();
    expect(((circle.children[0] as BoxPart).children[0] as BoxPart).style).toMatchObject({ borderRadius: "50%", backgroundColor: "rgb(236, 230, 240)" });
  });
});

import { describe, expect, it } from "vitest";
import { menuSearch } from "../../src/domain/blocks/dropdown-menu.ts";
import type { BoxPart, RenderContext, RenderPart, TextPart } from "../../src/index.ts";
import { render } from "./render.ts";

type Data = Record<string, unknown>;
const entry = (value: string, extra: Data = {}) => ({ value, label: value.toUpperCase(), ...extra });
const entries = [entry("one"), entry("two"), entry("three")];
const menu = (data: Data = {}, context?: RenderContext): BoxPart => render("dropdown_menu", { entries, ...data }, context);

/** The frame's parts: [anchor, sizers?]; anchor → [decorator, subtext?]; decorator → [leading?, content, trailing?, outline label?]. */
const anchor = (frame: BoxPart): BoxPart => frame.children[0] as BoxPart;
const sizers = (frame: BoxPart): BoxPart | undefined => frame.children[1] as BoxPart | undefined;
const decorator = (frame: BoxPart): BoxPart => anchor(frame).children[0] as BoxPart;
const slots = (frame: BoxPart): BoxPart[] => decorator(frame).children.filter((part): part is BoxPart => part.kind === "box" && part.style.flexDirection !== "column");
const line = (frame: BoxPart): TextPart => {
  const content = decorator(frame).children.find((part) => part.kind === "box" && part.style.flexDirection === "column") as BoxPart;
  const input = content.children.at(-1) as BoxPart;
  return input.children[0] as TextPart;
};
const panel = (frame: BoxPart): BoxPart => {
  if (frame.menu === undefined) throw new Error("no menu");
  return frame.menu.panel;
};
const items = (frame: BoxPart): BoxPart[] => panel(frame).children as BoxPart[];
const label = (item: RenderPart): string => (item as BoxPart).children.filter((part): part is TextPart => part.kind === "text").map((part) => part.runs[0]?.text).join("");

describe("dropdown_menu", () => {
  it("is as wide as its widest entry or label, at least 112, within a bounded parent; never greedy", () => {
    expect(menu().style).toMatchObject({ position: "relative", flex: "0 0 auto", width: "max-content", minWidth: "min(112px, 100%)", maxWidth: "100%" });
    const unbounded = menu({}, { axis: "v", hugW: true });
    expect(unbounded.style).toMatchObject({ width: "max-content", minWidth: 112 });
    expect(unbounded.style.maxWidth).toBeUndefined();
  });

  it("measures each entry and the label with hidden sizers, plus the trailing slot and the leading icon + 16", () => {
    const hidden = sizers(menu({ label: "Number" }));
    expect(hidden?.style).toMatchObject({ height: 0, overflow: "hidden", visibility: "hidden" });
    expect(hidden?.children).toHaveLength(4);
    expect(hidden?.children[0]).toMatchObject({ style: { paddingInlineStart: 16, paddingInlineEnd: 84, minWidth: 136, whiteSpace: "pre" }, children: [{ runs: [{ text: "ONE" }], style: { fontSize: 14, fontWeight: 500 } }] });
    expect(hidden?.children[3]).toMatchObject({ style: { paddingInlineStart: 4, paddingInlineEnd: 76 }, children: [{ runs: [{ text: "Number" }] }] });
    const lean = sizers(menu({ show_trailing_icon: false, leading_icon: { system_name: "magnifyingglass", icon_size: 30 } }));
    expect(lean?.children[0]).toMatchObject({ style: { paddingInlineEnd: 58, minWidth: 110 } });
    const iconed = sizers(menu({ entries: [entry("one", { leading_icon: { system_name: "star" }, trailing_icon: { system_name: "heart", icon_size: 16 } })] }));
    expect(iconed?.children[0]).toMatchObject({ style: { paddingInlineStart: 52, paddingInlineEnd: 112 } });
  });

  it("takes width (clamped to the parent) or expanded_insets instead, with no sizers", () => {
    const fixed = menu({ width: 200 });
    expect(fixed.style).toMatchObject({ width: 200, maxWidth: "100%" });
    expect(sizers(fixed)).toBeUndefined();
    const inset = menu({ expanded_insets: [{ anchor: "all", constant: 16 }] });
    expect(inset.style).toMatchObject({ width: "100%", alignSelf: "stretch", paddingInlineStart: 16, paddingInlineEnd: 16 });
    expect(sizers(inset)).toBeUndefined();
    expect(menu({ expanded_insets: [{ anchor: "all", constant: 16 }] }, { axis: "v", hugW: true }).style.width).toBe("max-content");
  });

  it("anchors a full-width outline text field showing the selected label, the underline variant on request", () => {
    const frame = menu({ initial_selection: "two" });
    expect(anchor(frame).style).toMatchObject({ flex: "0 0 auto", width: "100%", contain: "inline-size", display: "flex", flexDirection: "column" });
    expect(decorator(frame).style).toMatchObject({ borderRadius: 4, boxShadow: "inset 0 0 0 1px rgb(121, 116, 126)" });
    expect(line(frame).runs[0]?.text).toBe("TWO");
    expect(line(menu({ initial_selection: "missing", hint_text: "Pick" })).runs[0]?.text).toBe("Pick");
    expect(decorator(menu({ decoration: { variant: "underline" } })).style.boxShadow).toBe("inset 0 -1px 0 rgb(73, 69, 79)");
  });

  it("passes the label, helper, error, text style, alignment and lines through to the anchor", () => {
    const frame = menu({ label: "Number", helper_text: "Help", text_style: { font_size: 20 }, text_align: "center", max_lines: 2, initial_selection: "one" });
    expect(line(frame).style).toMatchObject({ fontSize: 20, textAlign: "center", whiteSpace: "pre-wrap" });
    expect(decorator(frame).children.at(-1)).toMatchObject({ kind: "text", runs: [{ text: "Number" }] });
    expect(anchor(frame).children[1]).toMatchObject({ children: [{ runs: [{ text: "Help" }] }] });
    expect(anchor(menu({ error_text: "Wrong", helper_text: "Help" })).children[1]).toMatchObject({ children: [{ runs: [{ text: "Wrong" }], style: { color: "rgb(179, 38, 30)" } }] });
  });

  it("draws the trailing drop arrow in a 56 slot, the open arrow while open, and a leading icon in a 48 slot", () => {
    const frame = menu({ leading_icon: { system_name: "magnifyingglass" } });
    const [leading, trailing] = slots(frame) as [BoxPart, BoxPart];
    expect(leading).toMatchObject({ style: { minWidth: 48, minHeight: 48 }, children: [{ kind: "icon", name: "magnifyingglass", size: 24, color: "rgb(73, 69, 79)" }] });
    expect(trailing.style).toMatchObject({ minWidth: 56, minHeight: 56 });
    const arrow = (trailing.children[0] as BoxPart).children[0] as BoxPart;
    expect(arrow.style).toMatchObject({ width: 0, height: 0, borderTop: "5px solid rgb(73, 69, 79)", borderInlineStart: "5px solid transparent" });
    const open = ((frame.menu?.openTrailing?.children[0] as BoxPart).children[0] as BoxPart).style;
    expect(open.borderBottom).toBe("5px solid rgb(73, 69, 79)");
    expect(slots(menu({ show_trailing_icon: false }))).toHaveLength(0);
    expect(menu({ show_trailing_icon: false }).menu?.openTrailing).toBeUndefined();
  });

  it("draws trailing_icon and selected_trailing_icon as glyphs", () => {
    const frame = menu({ trailing_icon: { system_name: "chevron.down" }, selected_trailing_icon: { system_name: "chevron.up" } });
    expect(slots(frame)[0]?.children[0]).toMatchObject({ kind: "icon", name: "chevron.down", size: 24 });
    expect(frame.menu?.openTrailing?.children[0]).toMatchObject({ kind: "icon", name: "chevron.up" });
    const openAnchor = frame.menu?.openChildren[0] as BoxPart;
    expect((openAnchor.children[0] as BoxPart).children.at(-1)).toBe(frame.menu?.openTrailing);
  });

  it("models the menu panel under the anchor: #F3EDF7, radius 4, elevation 3, padding 8, at least the anchor wide", () => {
    expect(panel(menu()).style).toMatchObject({
      position: "absolute",
      top: "100%",
      insetInlineStart: 0,
      minWidth: "100%",
      paddingTop: 8,
      backgroundColor: "rgb(243, 237, 247)",
      borderRadius: 4,
    });
    expect(panel(menu()).style.boxShadow).toContain("rgba(0, 0, 0, 0.3)");
    expect(panel(menu({ menu_height: 120 })).style).toMatchObject({ maxHeight: 120, overflowY: "auto" });
    expect(panel(menu({ menu_style: { max_width: 150 } })).style).toMatchObject({ minWidth: "min(100%, 150px)", maxWidth: 150 });
    expect(panel(menu({ menu_style: { max_width: 150 }, menu_height: 120 })).style.maxWidth).toBeUndefined();
    expect(panel(menu({ width: 200, menu_style: { max_width: 150 } })).style.minWidth).toBe(150);
    expect(panel(menu({ expanded_insets: [{ anchor: "all", constant: 8 }] })).style).toMatchObject({ insetInlineStart: 8, minWidth: "calc(100% - 16px)" });
    expect(panel(menu({ menu_style: { background_color: { color: "#FFFFFF" }, elevation: 0, corner_radius: 12 } })).style).toMatchObject({ backgroundColor: "rgb(255, 255, 255)", borderRadius: 12 });
    expect(panel(menu({ menu_style: { elevation: 0 } })).style.boxShadow).toBeUndefined();
  });

  it("lists each entry with its value, label and icons, a disabled entry at 38% and not selectable", () => {
    const frame = menu({ entries: [entry("one", { leading_icon: { system_name: "star" } }), entry("two", { is_enabled: false })] });
    const [first, second] = items(frame) as [BoxPart, BoxPart];
    expect(first).toMatchObject({ menuEntry: { value: "one", label: "ONE", enabled: true }, style: { minHeight: 48, minWidth: 64, paddingInlineStart: 12, gap: 12, cursor: "pointer" } });
    expect(first.children[0]).toMatchObject({ kind: "icon", name: "star", color: "rgb(73, 69, 79)" });
    expect(first.children[1]).toMatchObject({ style: { fontSize: 14, color: "rgb(29, 27, 32)", paddingInlineStart: 4, textOverflow: "ellipsis" } });
    expect(second).toMatchObject({ menuEntry: { value: "two", enabled: false }, style: { cursor: "default" }, children: [{ style: { color: "rgba(29, 27, 32, 0.38)" } }] });
    expect(items(menu({ leading_icon: { system_name: "magnifyingglass" } }))[0]?.style.paddingInlineStart).toBe(48);
  });

  it("highlights the first enabled entry containing the selected label unless enable_search is false", () => {
    const highlighted = items(menu({ entries: [entry("one"), entry("two", { is_enabled: false }), entry("twofold")], initial_selection: "two" }));
    expect(highlighted.map((item) => item.style.backgroundColor)).toEqual([undefined, undefined, "rgba(29, 27, 32, 0.12)"]);
    expect(items(menu({ initial_selection: "two", enable_search: false })).every((item) => item.style.backgroundColor === undefined)).toBe(true);
  });

  it("takes text input only with request_focus_on_tap, starting with the selected label", () => {
    const editable = menu({ initial_selection: "one", request_focus_on_tap: true, enable_filter: true });
    expect(editable.menu?.query).toEqual({ text: "ONE", filter: true, search: true });
    expect(line(editable).input).toEqual({ value: "ONE", placeholder: "", enabled: true });
    expect(line(menu({ request_focus_on_tap: true, hint_text: "Pick" })).input).toEqual({ value: "", placeholder: "Pick", enabled: true });
    const readOnly = menu({ initial_selection: "one" });
    expect(readOnly.menu?.query).toBeUndefined();
    expect(line(readOnly).input).toBeUndefined();
  });

  it("disables the anchor, its icons and every entry when is_enabled is false", () => {
    const frame = menu({ is_enabled: false, initial_selection: "one", request_focus_on_tap: true, leading_icon: { system_name: "magnifyingglass" } });
    expect(line(frame)).toMatchObject({ style: { color: "rgba(29, 27, 32, 0.38)" }, input: { enabled: false } });
    expect(slots(frame)[0]?.children[0]).toMatchObject({ color: "rgba(29, 27, 32, 0.38)" });
    expect(items(frame).map((item) => item.menuEntry?.enabled)).toEqual([false, false, false]);
  });

  it("reads the deprecated items as entries whose value is their label", () => {
    const frame = render("dropdown_menu", { items: ["Alpha", "Beta"], initial_selection: "Beta" });
    expect(items(frame).map((item) => item.menuEntry)).toEqual([
      { value: "Alpha", label: "Alpha", enabled: true },
      { value: "Beta", label: "Beta", enabled: true },
    ]);
    expect(items(frame).map(label)).toEqual(["Alpha", "Beta"]);
    expect(line(frame).runs[0]?.text).toBe("Beta");
  });
});

describe("menuSearch", () => {
  it("finds the first enabled entry whose lowercased label contains the needle, -1 for none or an empty needle", () => {
    const list = [
      { label: "Apple", enabled: true },
      { label: "Pineapple", enabled: false },
      { label: "APPLESAUCE", enabled: true },
    ];
    expect(menuSearch(list, "apple")).toBe(0);
    expect(menuSearch(list, "pine")).toBe(-1);
    expect(menuSearch(list, "sauce")).toBe(2);
    expect(menuSearch(list, "")).toBe(-1);
  });
});

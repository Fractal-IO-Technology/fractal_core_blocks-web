import { describe, expect, it } from "vitest";
import type { BoxPart, RenderContext, RenderPart, SlotPart } from "../../src/index.ts";
import { render } from "./render.ts";

const item = { type: "text", data: { text: "Hi" } };
const section = (title: string) => ({ type: "list_section", data: { title, children: [item] } });
const separator = { height: 3, color: { color: "#FF0000" } };
const list = (data: Record<string, unknown> = {}, context?: RenderContext) => render("list", { children: [item, item], ...data }, context);
const ITEM: RenderContext = { axis: "v", tightW: true, hugH: true, rigid: true };
const GROUPED_LINE = "rgba(60, 60, 67, 0.29)";

const kinds = (parts: readonly RenderPart[]): string[] => parts.map((part) => (part.kind === "slot" ? `item ${String(part.index)}` : "box"));
/** The line box of a separator (a `divider` frame around its line). */
const lineOf = (part: RenderPart): BoxPart => (part as BoxPart).children[0] as BoxPart;

describe("list", () => {
  it("fills its parent and scrolls vertically, each item on its own with a tight width and an unbounded height", () => {
    const part = list();
    expect(part.style).toEqual({
      flex: "1 1 0px",
      width: "100%",
      maxHeight: "100%",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      justifyContent: "flex-start",
      overflowX: "hidden",
      overflowY: "auto",
      scrollbarWidth: "none",
      paddingTop: 0,
      paddingBottom: 0,
      paddingInlineStart: 0,
      paddingInlineEnd: 0,
    });
    expect(part.children).toEqual([
      { kind: "slot", key: "children", index: 0, context: ITEM },
      { kind: "slot", key: "children", index: 1, context: ITEM },
    ]);
  });

  it("stretches every item to the largest one on an unbounded cross axis", () => {
    expect((list({}, { axis: "v", hugW: true }).children[0] as SlotPart).context).toEqual({ axis: "v", hugW: true, stretchCross: true, hugH: true, rigid: true });
  });

  it("draws the separator between adjacent items, a divider across the list", () => {
    const part = list({ children: [item, item, item], separator });
    expect(kinds(part.children)).toEqual(["item 0", "box", "item 1", "box", "item 2"]);
    expect((part.children[1] as BoxPart).style).toMatchObject({ flex: "0 0 auto", width: "100%", height: 3 });
    expect(lineOf(part.children[1] as RenderPart).style.backgroundColor).toBe("rgb(255, 0, 0)");
  });

  it("forces each item to height_row in a box of that height, a negative one counting as 0", () => {
    const part = list({ height_row: 44 });
    expect((part.children[0] as BoxPart).style).toEqual({ flex: "0 0 auto", display: "flex", flexDirection: "column", height: 44 });
    expect(((part.children[0] as BoxPart).children[0] as SlotPart).context).toEqual({ axis: "v", tightW: true, tightH: true, rigid: true });
    expect((list({ height_row: -5 }).children[0] as BoxPart).style.height).toBe(0);
  });

  it("lays a horizontal list out along x, always plain", () => {
    const part = list({ is_vertical: false, list_style: "grouped" });
    expect(part.style).toMatchObject({ flexDirection: "row", overflowX: "auto", overflowY: "hidden" });
    expect(part.style.backgroundColor).toBeUndefined();
    expect((part.children[0] as SlotPart).context).toEqual({ axis: "h", tightH: true, hugW: true, rigid: true });
  });

  it("puts each run of items in an inset, rounded group, the grouped line between its rows, sections on their own", () => {
    const part = list({ list_style: "inset_grouped", children: [item, item, section("A"), item] });
    expect(part.style).toMatchObject({ gap: 16, backgroundColor: "rgb(242, 242, 247)" });
    expect(kinds(part.children)).toEqual(["box", "item 2", "box"]);
    const group = part.children[0] as BoxPart;
    expect(group.style).toEqual({
      flex: "0 0 auto",
      display: "flex",
      flexDirection: "column",
      marginInline: 16,
      backgroundColor: "rgb(255, 255, 255)",
      borderRadius: 10,
      overflow: "hidden",
    });
    expect(kinds(group.children)).toEqual(["item 0", "box", "item 1"]);
    expect(lineOf(group.children[1] as RenderPart).style).toMatchObject({ marginInlineStart: 16, backgroundColor: GROUPED_LINE });
    expect((part.children[1] as SlotPart).context).toEqual({ ...ITEM, list: "inset_grouped" });
  });

  it("gives a section the list's style and separator through its context", () => {
    expect((list({ list_style: "grouped", separator, children: [section("A")] }).children[0] as SlotPart).context).toEqual({ ...ITEM, list: "grouped", listSeparator: separator });
    expect((list({ children: [section("A")] }).children[0] as SlotPart).context).toEqual({ ...ITEM, list: "plain" });
  });

  it("uses the list's separator in a group over the recipe's", () => {
    const group = list({ list_style: "grouped", separator }).children[0] as BoxPart;
    expect(group.style).toEqual({ flex: "0 0 auto", display: "flex", flexDirection: "column", backgroundColor: "rgb(255, 255, 255)" });
    expect(lineOf(group.children[1] as RenderPart).style.backgroundColor).toBe("rgb(255, 0, 0)");
  });

  it("groups a sidebar list with no fill and no line, 8 apart and 8 in", () => {
    const part = list({ list_style: "sidebar" });
    expect(part.style.gap).toBe(8);
    expect(part.style.backgroundColor).toBeUndefined();
    const group = part.children[0] as BoxPart;
    expect(group.style).toEqual({ flex: "0 0 auto", display: "flex", flexDirection: "column", marginInline: 8 });
    expect(kinds(group.children)).toEqual(["item 0", "item 1"]);
  });

  it("reads an unknown list_style as plain", () => {
    expect(list({ list_style: "fancy" })).toEqual(list());
  });

  it("follows the scroll keys of single_child_scroll and pads its viewport", () => {
    expect(list({ reverse: true }).style.flexDirection).toBe("column-reverse");
    expect(list({ shrink_wrap: true }).style.flex).toBe("0 1 auto");
    expect(list({}, { axis: "v", hugH: true }).style.overflowY).toBe("hidden");
    expect(list({ physics: "never" }).style.overflowY).toBe("hidden");
    expect(list({ keyboard_dismiss_behavior: "on_drag" }).keyboardDismiss).toBe("on_drag");
    expect(list({ padding: [{ anchor: "all", constant: -4 }] }).style.paddingTop).toBe(0);
  });
});

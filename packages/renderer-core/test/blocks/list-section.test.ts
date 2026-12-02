import { describe, expect, it } from "vitest";
import type { BoxPart, RenderContext, RenderPart, SlotPart, TextPart } from "../../src/index.ts";
import { render } from "./render.ts";

const row = { type: "text", data: { text: "Hi" } };
const separator = { height: 3, color: { color: "#FF0000" } };
/** A section as a list lays its items out: a tight width, an unbounded height. */
const IN_LIST: RenderContext = { axis: "v", tightW: true, hugH: true, rigid: true };
const ROW: RenderContext = { axis: "v", tightW: true, hugH: true, rigid: true };
const section = (data: Record<string, unknown>, context: RenderContext = IN_LIST) => render("list_section", { children: [row, row], ...data }, context);

const headerOf = (part: BoxPart): TextPart => part.children[0] as TextPart;
const groupOf = (part: BoxPart): BoxPart => part.children.at(-1) as BoxPart;
const kinds = (parts: readonly RenderPart[]): string[] => parts.map((part) => (part.kind === "slot" ? `row ${String(part.index)}` : part.kind));

describe("list_section", () => {
  it("is a column filling a bounded width: its rows in a plain group, outside a list", () => {
    const part = section({});
    expect(part.style).toEqual({ flex: "0 0 auto", width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column" });
    expect(kinds(part.children)).toEqual(["box"]);
    expect(groupOf(part).style).toEqual({ flex: "0 0 auto", display: "flex", flexDirection: "column" });
    expect(groupOf(part).children).toEqual([
      { kind: "slot", key: "children", index: 0, context: ROW },
      { kind: "slot", key: "children", index: 1, context: ROW },
    ]);
  });

  it("draws its title as a header in the section ink, as written in a plain list", () => {
    const header = headerOf(section({ title: "Mixed Case" }));
    expect(header.runs).toEqual([{ text: "Mixed Case" }]);
    expect(header.style).toMatchObject({
      fontSize: 13,
      fontWeight: 400,
      color: "rgba(60, 60, 67, 0.6)",
      paddingInlineStart: 16,
      paddingInlineEnd: 16,
      paddingTop: 0,
      paddingBottom: 6,
      contain: "inline-size",
    });
  });

  it("draws no header for an absent or empty title", () => {
    expect(kinds(section({ title: "" }).children)).toEqual(["box"]);
    expect(kinds(section({ title: 7 }).children)).toEqual(["box"]);
  });

  it("takes the inset grouped recipe from its list: an uppercase header padded past the inset, a rounded white group with the grouped line", () => {
    const part = section({ title: "Mixed Case" }, { ...IN_LIST, list: "inset_grouped" });
    expect(headerOf(part).runs).toEqual([{ text: "MIXED CASE" }]);
    expect(headerOf(part).style).toMatchObject({ paddingInlineStart: 32, paddingInlineEnd: 32 });
    expect(groupOf(part).style).toEqual({
      flex: "0 0 auto",
      display: "flex",
      flexDirection: "column",
      marginInline: 16,
      backgroundColor: "rgb(255, 255, 255)",
      borderRadius: 10,
      overflow: "hidden",
    });
    expect(kinds(groupOf(part).children)).toEqual(["row 0", "box", "row 1"]);
    expect(((groupOf(part).children[1] as BoxPart).children[0] as BoxPart).style.backgroundColor).toBe("rgba(60, 60, 67, 0.29)");
  });

  it("puts the list's separator between its rows in a grouped list, and none in a plain one", () => {
    const grouped = groupOf(section({}, { ...IN_LIST, list: "grouped", listSeparator: separator }));
    expect(((grouped.children[1] as BoxPart).children[0] as BoxPart).style.backgroundColor).toBe("rgb(255, 0, 0)");
    expect(kinds(groupOf(section({}, { ...IN_LIST, listSeparator: separator })).children)).toEqual(["row 0", "row 1"]);
  });

  it("keeps a sidebar header in its case, padded past the 8 inset", () => {
    const part = section({ title: "Side" }, { ...IN_LIST, list: "sidebar" });
    expect(headerOf(part).runs).toEqual([{ text: "Side" }]);
    expect(headerOf(part).style).toMatchObject({ paddingInlineStart: 24 });
  });

  it("stretches its rows to the widest on an unbounded width", () => {
    const part = section({}, { axis: "v", hugW: true, stretchCross: true, hugH: true, rigid: true });
    expect((groupOf(part).children[0] as SlotPart).context).toEqual({ axis: "v", hugW: true, stretchCross: true, hugH: true, rigid: true });
  });
});

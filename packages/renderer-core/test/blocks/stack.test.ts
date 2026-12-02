import { describe, expect, it } from "vitest";
import type { RenderContext, SlotPart } from "../../src/index.ts";
import { render } from "./render.ts";

const text = (value: string) => ({ type: "text", data: { text: value } });
const flex = (type: string, share?: number) => ({ type, data: { ...(share === undefined ? {} : { flex: share }), child: text("e") } });
const slots = (type: string, data: Record<string, unknown>, context: RenderContext = { axis: "v" }) => render(type, data, context).children as SlotPart[];

describe("column and row", () => {
  it("lay their children out along their axis, centered across it, from the start, with no gap", () => {
    expect(render("column", { children: [text("a")] }).style).toMatchObject({ display: "flex", flexDirection: "column", alignItems: "safe center", justifyContent: "flex-start", gap: 0 });
    expect(render("row", { children: [text("a")] }).style).toMatchObject({ flexDirection: "row", alignItems: "safe center" });
  });

  it("render each child as a slot of `children`, rigid and unbounded along the stack", () => {
    expect(slots("column", { children: [text("a"), text("b")] })).toEqual([
      { kind: "slot", key: "children", index: 0, context: { axis: "v", flexChild: true, hugH: true, rigid: true } },
      { kind: "slot", key: "children", index: 1, context: { axis: "v", flexChild: true, hugH: true, rigid: true } },
    ]);
    expect(slots("row", { children: [text("a")] })[0]?.context).toEqual({ axis: "h", flexChild: true, hugW: true, rigid: true });
  });

  it("render no slot without children", () => {
    expect(render("column").children).toEqual([]);
  });

  it("give a lone loose flexible the packed plan and flex children beside one their share of the free space", () => {
    expect(slots("column", { children: [text("a"), flex("flexible")] }).map((part) => part.context)).toEqual([
      { axis: "v", flexChild: true, hugH: true, rigid: true },
      { axis: "v", flexChild: true, flexPacked: true },
    ]);
    const shares = slots("row", { spacing: 8, children: [{ type: "icon_button", data: {} }, flex("flexible", 1), flex("expanded", 2)] }, { axis: "h" }).map((part) => part.context.flexShare);
    expect(shares).toEqual([undefined, "calc((100% - 64px) * 1 / 3)", "calc((100% - 64px) * 2 / 3)"]);
    expect(slots("row", { children: [flex("expanded"), flex("expanded")] }, { axis: "h" }).map((part) => part.context.flexShare)).toEqual([undefined, undefined]);
  });

  it("plan no flex share on an unbounded main axis", () => {
    expect(slots("column", { children: [flex("flexible")] }, { axis: "v", hugH: true })[0]?.context).toEqual({ axis: "v", hugH: true, flexChild: true });
  });

  it("place the children along the main axis by `main_axis_alignment`, keeping an overflow at the start", () => {
    const justify = (value: string) => render("column", { main_axis_alignment: value }).style.justifyContent;
    expect(["start", "end", "center", "space_between", "space_around", "space_evenly", "sideways"].map(justify)).toEqual([
      "flex-start",
      "safe flex-end",
      "safe center",
      "space-between",
      "space-around",
      "space-evenly",
      "flex-start",
    ]);
  });

  it("use `spacing` as the gap, with a negative spacing as 0", () => {
    expect(render("row", { spacing: 12 }).style.gap).toBe(12);
    expect(render("row", { spacing: -4 }).style.gap).toBe(0);
  });

  it("align the children across the axis by `alignment`", () => {
    const align = (value: string) => render("column", { alignment: value }).style.alignItems;
    expect(["start", "end", "center"].map(align)).toEqual(["flex-start", "safe flex-end", "safe center"]);
  });

  it("stretch the children to a bounded cross axis, and keep them at the start on an unbounded one", () => {
    expect(render("column", { alignment: "stretch" }).style.alignItems).toBe("stretch");
    expect(slots("column", { alignment: "stretch", children: [text("a")] })[0]?.context).toMatchObject({ tightW: true });
    expect(render("column", { alignment: "stretch" }, { axis: "v", hugW: true }).style.alignItems).toBe("flex-start");
    expect(slots("column", { alignment: "stretch", children: [text("a")] }, { axis: "v", hugW: true })[0]?.context.tightW).toBeUndefined();
  });

  it("align a row on the first baseline, the children with no baseline at the top, and a column at the start", () => {
    const row = render("row", { alignment: "baseline", children: [text("a"), { type: "divider" }] }, { axis: "h" });
    expect(row.style.alignItems).toBe("baseline");
    expect((row.children as SlotPart[]).map((part) => part.context.noBaseline)).toEqual([undefined, true]);
    expect(render("column", { alignment: "baseline" }).style.alignItems).toBe("flex-start");
  });

  it("reverse the main axis with `vertical_direction: up` in a column and `text_direction: rtl` in a row", () => {
    expect(render("column", { vertical_direction: "up" }).style.flexDirection).toBe("column-reverse");
    expect(render("row", { text_direction: "rtl" }).style.flexDirection).toBe("row-reverse");
    expect(render("column", { text_direction: "rtl" }).style.flexDirection).toBe("column");
  });

  it("flip the cross start and end with `text_direction: rtl` in a column and `vertical_direction: up` in a row", () => {
    expect(render("column", { text_direction: "rtl", alignment: "start" }).style.alignItems).toBe("flex-end");
    expect(render("row", { vertical_direction: "up", alignment: "end" }).style.alignItems).toBe("safe flex-start");
  });

  it("are at most their parent across a bounded cross axis", () => {
    expect(render("column").style.maxWidth).toBe("100%");
    expect(render("row", {}, { axis: "v" }).style.maxHeight).toBe("100%");
    expect(render("column", {}, { axis: "v", hugW: true }).style.maxWidth).toBeUndefined();
  });

  it("clip their children only with a known `clip_behavior`", () => {
    expect(render("row", { clip_behavior: "hard_edge" }).style.overflow).toBe("hidden");
    expect(render("row", { clip_behavior: "none" }).style.overflow).toBeUndefined();
  });

  it("give a row nested in a column an unbounded height", () => {
    const [nested] = slots("column", { children: [{ type: "row", data: { children: [text("a")] } }] });
    expect(nested?.context).toMatchObject({ hugH: true });
    const inner = render("row", { children: [text("a")] }, nested?.context);
    expect(inner.style.maxHeight).toBeUndefined();
    expect((inner.children as SlotPart[])[0]?.context).toEqual({ axis: "h", hugH: true, flexChild: true, hugW: true, rigid: true });
  });
});

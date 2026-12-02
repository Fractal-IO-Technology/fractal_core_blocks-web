import { describe, expect, it } from "vitest";
import type { BoxPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

const child = { type: "text", data: { text: "a" } };
const edges = (anchors: Record<string, number>) => Object.entries(anchors).map(([anchor, constant]) => ({ anchor, constant }));
/** The inner box of a `padding`, which carries the insets and holds the child. */
const insetsOf = (data: Record<string, unknown>) => only(render("padding", data)) as BoxPart;

describe("padding", () => {
  it("is a frame at most its parent's size, holding one box that fills it with the insets", () => {
    const part = render("padding", { padding: edges({ all: 8 }), child });
    expect(part.style).toMatchObject({ boxSizing: "border-box", maxWidth: "100%", maxHeight: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "flex-start" });
    expect(only(part)).toMatchObject({ kind: "box", style: { boxSizing: "border-box", flex: "1 1 auto", alignSelf: "stretch", minWidth: 0, minHeight: 0, paddingTop: 8, paddingBottom: 8, paddingInlineStart: 8, paddingInlineEnd: 8 } });
  });

  it("reads every padding form, with a negative inset as 0", () => {
    expect(insetsOf({ padding: edges({ horizontal: 4, vertical: 2 }) }).style).toMatchObject({ paddingTop: 2, paddingBottom: 2, paddingInlineStart: 4, paddingInlineEnd: 4 });
    expect(insetsOf({ padding: edges({ top: 1, start: 3 }) }).style).toMatchObject({ paddingTop: 1, paddingBottom: 0, paddingInlineStart: 3, paddingInlineEnd: 0 });
    expect(insetsOf({ padding: edges({ all: -6 }) }).style).toMatchObject({ paddingTop: 0, paddingInlineEnd: 0 });
    expect(insetsOf({}).style).toMatchObject({ paddingTop: 0, paddingBottom: 0, paddingInlineStart: 0, paddingInlineEnd: 0 });
  });

  it("is only its insets without a child", () => {
    expect(insetsOf({ padding: edges({ all: 8 }) }).children).toEqual([]);
  });

  it("passes its parent's unbounded and tight axes on to the child", () => {
    expect(insetsOf({ child }).children).toEqual([{ kind: "slot", key: "child", context: { axis: "v" } }]);
    const tight = only(render("padding", { child }, { axis: "h", hugH: true, tightW: true })) as BoxPart;
    expect(tight.children).toEqual([{ kind: "slot", key: "child", context: { axis: "h", hugH: true, tightW: true } }]);
  });

  it("is not capped on an axis its parent leaves unbounded", () => {
    const style = render("padding", { child }, { axis: "v", hugW: true, hugH: true }).style;
    expect(style.maxWidth).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
  });
});

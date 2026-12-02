import { describe, expect, it } from "vitest";
import type { RenderContext, SlotPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

const child = { type: "text", data: { text: "Hi" } };
const scroll = (data: Record<string, unknown> = {}, context?: RenderContext) => render("single_child_scroll", { child, ...data }, context);
/** A non-flex child of a column: unbounded along it, rigid. */
const IN_COLUMN: RenderContext = { axis: "v", flexChild: true, hugH: true, rigid: true };

describe("single_child_scroll", () => {
  it("is a vertical viewport that hugs its child, capped at the parent, and scrolls along its main axis", () => {
    const part = scroll();
    expect(part.style).toEqual({
      flex: "0 1 auto",
      maxWidth: "100%",
      maxHeight: "100%",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-start",
      justifyContent: "flex-start",
      overflowX: "hidden",
      overflowY: "auto",
      scrollbarWidth: "none",
      paddingTop: 0,
      paddingBottom: 0,
      paddingInlineStart: 0,
      paddingInlineEnd: 0,
    });
    expect(only(part)).toEqual({ kind: "slot", key: "child", context: { axis: "v", hugH: true } });
  });

  it("gives a horizontal scroll's child an unbounded width and scrolls along x", () => {
    const part = scroll({ is_vertical: false });
    expect(part.style).toMatchObject({ flexDirection: "row", overflowX: "auto", overflowY: "hidden" });
    expect((only(part) as SlotPart).context).toEqual({ axis: "h", hugW: true });
  });

  it("starts at the end when reversed", () => {
    expect(scroll({ reverse: true }).style.flexDirection).toBe("column-reverse");
    expect(scroll({ is_vertical: false, reverse: true }).style.flexDirection).toBe("row-reverse");
  });

  it("passes a tight cross axis on to its child, and only the cross one", () => {
    expect((only(scroll({}, { axis: "v", tightW: true, tightH: true })) as SlotPart).context).toEqual({ axis: "v", hugH: true, tightW: true });
  });

  it("hugs and never shrinks as a direct child of a stack, which lays it out unbounded along its main axis", () => {
    const part = scroll({}, IN_COLUMN);
    expect(part.style.flex).toBe("0 0 auto");
    expect(part.style.maxHeight).toBeUndefined();
    expect(part.style.maxWidth).toBe("100%");
    // Even without `rigid` (a flex child laid out on a bounded main axis), it neither grows nor shrinks.
    expect(scroll({}, { axis: "h", flexChild: true }).style).toMatchObject({ flex: "0 0 auto", maxHeight: "100%" });
  });

  it("follows the scroll keys: clip_behavior none is visible, physics never hides, bouncing / clamping set the overscroll", () => {
    expect(scroll({ clip_behavior: "none" }).style).toMatchObject({ overflowX: "visible", overflowY: "visible" });
    expect(scroll({ physics: "never" }).style).toMatchObject({ overflowX: "hidden", overflowY: "hidden" });
    expect(scroll({ physics: "bouncing" }).style.overscrollBehaviorY).toBe("auto");
    expect(scroll({ physics: "clamping", is_vertical: false }).style.overscrollBehaviorX).toBe("none");
    expect(scroll().style.overscrollBehaviorY).toBeUndefined();
  });

  it("marks a keyboard_dismiss_behavior of on_drag, and nothing else", () => {
    expect(scroll({ keyboard_dismiss_behavior: "on_drag" }).keyboardDismiss).toBe("on_drag");
    expect(scroll({ keyboard_dismiss_behavior: "manual" }).keyboardDismiss).toBeUndefined();
  });

  it("insets its child by padding, a negative constant counting as 0", () => {
    expect(scroll({ padding: [{ anchor: "all", constant: 12 }] }).style).toMatchObject({ paddingTop: 12, paddingBottom: 12, paddingInlineStart: 12, paddingInlineEnd: 12 });
    expect(scroll({ padding: [{ anchor: "all", constant: -6 }] }).style.paddingTop).toBe(0);
  });

  it("is an empty viewport without a child", () => {
    expect(render("single_child_scroll").children).toEqual([]);
  });
});

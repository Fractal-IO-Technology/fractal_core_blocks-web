import { describe, expect, it } from "vitest";
import type { BoxPart, SlotPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

const child = { type: "text", data: { text: "Hi" } };
const red = { color: "#FF0000" };
const ZERO_RADII = { borderStartStartRadius: 0, borderStartEndRadius: 0, borderEndStartRadius: 0, borderEndEndRadius: 0 };

describe("container", () => {
  it("fills its parent without a child: a column box at the top start, capped at the parent's height", () => {
    const decoration = render("container");
    expect(decoration.children).toEqual([]);
    expect(decoration.style).toEqual({
      flex: "1 1 0px",
      width: "100%",
      maxHeight: "100%",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      justifyContent: "flex-start",
      alignItems: "flex-start",
      paddingTop: 0,
      paddingBottom: 0,
      paddingInlineStart: 0,
      paddingInlineEnd: 0,
      ...ZERO_RADII,
    });
  });

  it("holds its child in a slot laid out on the vertical axis", () => {
    expect(only(render("container", { child }))).toEqual({ kind: "slot", key: "child", context: { axis: "v" } });
  });

  it("is exactly its size, and forces its child to fill that tight box", () => {
    const decoration = render("container", { size: { width: 120, height: 80 }, child });
    expect(decoration.style).toMatchObject({ width: 120, height: 80, maxWidth: "100%", maxHeight: "100%" });
    expect((only(decoration) as SlotPart).context).toEqual({ axis: "v", tightW: true, tightH: true });
  });

  it("bounds itself with constraints and caps its child at the maximum height inside the padding", () => {
    const decoration = render("container", { constraints: { min_width: 40, max_height: 100 }, padding: [{ anchor: "all", constant: 10 }], child });
    expect(decoration.style).toMatchObject({ maxHeight: 100, minWidth: 40, paddingTop: 10, paddingInlineEnd: 10 });
    expect((only(decoration) as SlotPart).context).toEqual({ axis: "v", capH: 80 });
  });

  it("places its child by alignment_geometry without forcing it, even in a tight box", () => {
    const decoration = render("container", { size: { width: 100, height: 100 }, alignment_geometry: "bottom_end", child });
    expect(decoration.style).toMatchObject({ justifyContent: "flex-end", alignItems: "flex-end" });
    expect((only(decoration) as SlotPart).context).toEqual({ axis: "v" });
  });

  it("paints its fill, then the shadow under the border, and insets the child by the border width", () => {
    const decoration = render("container", {
      background_color: red,
      shadow: { x: 0, y: 2, radius: 4 },
      border: { color: { color: "#0000FF" }, width: 2 },
      corner_radius: 8,
      child,
    });
    expect(decoration.style).toMatchObject({
      backgroundColor: "rgb(255, 0, 0)",
      boxShadow: "0px 2px 8px rgb(0, 0, 0), inset 0 0 0 2px rgb(0, 0, 255)",
      paddingTop: 2,
      paddingInlineStart: 2,
      borderStartStartRadius: 8,
    });
  });

  it("paints a circle as a disc layer behind the child, in a stacking context", () => {
    const decoration = render("container", { shape: "circle", background_color: red, size: { width: 60, height: 40 }, child });
    expect(decoration.style).toMatchObject({ position: "relative", zIndex: 0, borderStartStartRadius: "50%" });
    expect(decoration.style.backgroundColor).toBeUndefined();
    const [disc, slot] = decoration.children as [BoxPart, SlotPart];
    expect(disc.style).toMatchObject({ position: "absolute", zIndex: -1, containerType: "size" });
    expect((only(disc) as BoxPart).style).toEqual({ flex: "none", width: "100cqmin", height: "100cqmin", borderRadius: "50%", backgroundColor: "rgb(255, 0, 0)" });
    expect(slot.kind).toBe("slot");
  });

  it("clips its child only for a clip_behavior other than none", () => {
    expect(render("container", { clip_behavior: "hard_edge" }).style.overflow).toBe("hidden");
    expect(render("container", { clip_behavior: "none" }).style.overflow).toBeUndefined();
  });

  it("draws a foreground decoration over the child", () => {
    const decoration = render("container", { foreground_decoration: { color: red }, child });
    expect(decoration.style.position).toBe("relative");
    const [, front] = decoration.children as [SlotPart, BoxPart];
    expect(front.style).toEqual({ position: "absolute", inset: 0, pointerEvents: "none", ...ZERO_RADII, backgroundColor: "rgb(255, 0, 0)" });
  });

  it("transforms around transform_alignment without changing layout", () => {
    const decoration = render("container", { transform: { translate_x: 4, rotation_degrees: 45, scale_x: 2, scale_y: 2 }, transform_alignment: "center" });
    expect(decoration.style).toMatchObject({ transform: "translate(4px, 0px) rotate(45deg) scale(2, 2)", transformOrigin: "50% 50%" });
  });

  it("wraps the decoration in a margin box that carries the margin as padding and the transform", () => {
    const frame = render("container", { margin: [{ anchor: "all", constant: 6 }], transform: { rotation_degrees: 90 }, background_color: red });
    expect(frame.style).toMatchObject({ paddingTop: 6, paddingInlineEnd: 6, transform: "rotate(90deg)", transformOrigin: "0% 0%", alignItems: "flex-start" });
    const decoration = only(frame) as BoxPart;
    expect(decoration.style).toMatchObject({ backgroundColor: "rgb(255, 0, 0)" });
    expect(decoration.style.transform).toBeUndefined();
  });

  it("blends with what is behind it by background_blend_mode", () => {
    expect(render("container", { background_blend_mode: "multiply" }).style.mixBlendMode).toBe("multiply");
  });
});

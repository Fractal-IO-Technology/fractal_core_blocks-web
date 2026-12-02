import { describe, expect, it } from "vitest";
import type { BoxPart, SlotPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

const child = { type: "text", data: { text: "Hi" } };
const LEVEL_1 = "0px 1px 2px 0px rgba(0, 0, 0, 0.3), 0px 1px 3px 1px rgba(0, 0, 0, 0.15)";
const LEVEL_3 = "0px 1px 2px 0px rgba(0, 0, 0, 0.3), 0px 2px 6px 2px rgba(0, 0, 0, 0.15)";

/** The card box inside the block's frame. */
const cardOf = (frame: BoxPart): BoxPart => only(frame) as BoxPart;

describe("card", () => {
  it("is an elevated card by default: a frame padded by the 4 point margin around the card box", () => {
    const frame = render("card");
    expect(frame.style).toEqual({
      flex: "0 1 auto",
      maxWidth: "100%",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-start",
      paddingTop: 4,
      paddingBottom: 4,
      paddingInlineStart: 4,
      paddingInlineEnd: 4,
    });
    const card = cardOf(frame);
    expect(card.children).toEqual([]);
    expect(card.style).toEqual({
      flex: "0 1 auto",
      maxWidth: "100%",
      minHeight: 0,
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      justifyContent: "flex-start",
      alignItems: "flex-start",
      borderStartStartRadius: 12,
      borderStartEndRadius: 12,
      borderEndStartRadius: 12,
      borderEndEndRadius: 12,
      backgroundColor: "rgb(247, 242, 250)",
      boxShadow: LEVEL_1,
    });
  });

  it("fills a filled card with surfaceContainerHighest and casts no shadow", () => {
    const card = cardOf(render("card", { variant: "filled" }));
    expect(card.style.backgroundColor).toBe("rgb(230, 224, 233)");
    expect(card.style.boxShadow).toBeUndefined();
  });

  it("outlines an outlined card with outlineVariant in a layer over the child", () => {
    const card = cardOf(render("card", { variant: "outlined", child }));
    expect(card.style).toMatchObject({ backgroundColor: "rgb(254, 247, 255)", position: "relative" });
    const [slot, front] = card.children as [SlotPart, BoxPart];
    expect(slot.kind).toBe("slot");
    expect(front.style).toMatchObject({ position: "absolute", inset: 0, pointerEvents: "none", borderStartStartRadius: 12, boxShadow: "inset 0 0 0 1px rgb(202, 196, 208)" });
  });

  it("draws the border under the child, on the card box, with border_on_foreground false", () => {
    const card = cardOf(render("card", { border: { color: { color: "#0000FF" }, width: 2 }, border_on_foreground: false, child }));
    expect(card.style.boxShadow).toBe(`${LEVEL_1}, inset 0 0 0 2px rgb(0, 0, 255)`);
    expect(card.children).toHaveLength(1);
  });

  it("takes the highest Material elevation level at or below elevation, in shadow_color", () => {
    expect(cardOf(render("card", { elevation: 3 })).style.boxShadow).toBe(LEVEL_3);
    expect(cardOf(render("card", { elevation: 5 })).style.boxShadow).toBe(LEVEL_3);
    expect(cardOf(render("card", { elevation: 1, shadow_color: { color: "#FF0000" } })).style.boxShadow).toBe(
      "0px 1px 2px 0px rgba(255, 0, 0, 0.3), 0px 1px 3px 1px rgba(255, 0, 0, 0.15)",
    );
    expect(cardOf(render("card", { elevation: 0 })).style.boxShadow).toBeUndefined();
  });

  it("replaces the elevation shadow with shadow", () => {
    expect(cardOf(render("card", { shadow: { x: 0, y: 2, radius: 3, color: { color: "#000000" } } })).style.boxShadow).toBe("0px 2px 6px rgb(0, 0, 0)");
  });

  it("overlays surface_tint_color at the elevation's opacity", () => {
    const card = cardOf(render("card", { surface_tint_color: { color: "#6750A4" } }));
    expect(card.style).toMatchObject({ backgroundColor: "rgb(247, 242, 250)", backgroundImage: "linear-gradient(rgba(103, 80, 164, 0.05), rgba(103, 80, 164, 0.05))" });
    expect(cardOf(render("card", { variant: "filled", surface_tint_color: { color: "#6750A4" } })).style.backgroundImage).toBeUndefined();
  });

  it("passes loose constraints to its child, capped at what the frame leaves", () => {
    expect((only(cardOf(render("card", { child }))) as SlotPart).context).toEqual({ axis: "v", capH: "100%" });
  });

  it("keeps its exact size past the frame and forces its child to it", () => {
    const frame = render("card", { size: { width: 100, height: 50 }, child });
    expect(frame.style).toMatchObject({ maxHeight: "100%", minHeight: 0 });
    const card = cardOf(frame);
    expect(card.style).toMatchObject({ flex: "0 0 auto", width: 100, height: 50 });
    expect(card.style.maxWidth).toBeUndefined();
    expect(card.style.maxHeight).toBeUndefined();
    expect((only(card) as SlotPart).context).toEqual({ axis: "v", tightW: true, tightH: true });
  });

  it("places its child by alignment_geometry without forcing it", () => {
    const card = cardOf(render("card", { size: { width: 100, height: 50 }, alignment_geometry: "center", child }));
    expect(card.style).toMatchObject({ justifyContent: "center", alignItems: "center" });
    expect((only(card) as SlotPart).context).toEqual({ axis: "v" });
  });

  it("paints a circle card as a disc layer behind the child", () => {
    const card = cardOf(render("card", { shape: "circle", child }));
    expect(card.style).toMatchObject({ position: "relative", zIndex: 0, borderStartStartRadius: "50%" });
    expect(card.style.backgroundColor).toBeUndefined();
    const [disc] = card.children as [BoxPart, SlotPart];
    expect((only(disc) as BoxPart).style).toMatchObject({ borderRadius: "50%", backgroundColor: "rgb(247, 242, 250)", boxShadow: LEVEL_1 });
  });

  it("clips its child to the shape for a clip_behavior other than none, and takes its own margin", () => {
    const frame = render("card", { clip_behavior: "anti_alias", margin: [{ anchor: "all", constant: 0 }], corner_radius: 4 });
    expect(frame.style).toMatchObject({ paddingTop: 0, paddingInlineStart: 0 });
    expect(cardOf(frame).style).toMatchObject({ overflow: "hidden", borderStartStartRadius: 4 });
  });
});

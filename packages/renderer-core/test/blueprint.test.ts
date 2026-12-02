import { describe, expect, it } from "vitest";
import { BLUEPRINT_INK, BLUEPRINT_PAPER, blueprintPart, blueprintScreenStyle, blueprintStyle } from "../src/index.ts";
import type { BoxPart, IconPart, ImagePart, SlotPart, TextPart } from "../src/index.ts";

const json = (value: unknown): string => JSON.stringify(value);

describe("blueprintStyle", () => {
  it("drops every paint key and keeps the layout keys in order", () => {
    const style = {
      width: 10,
      backgroundColor: "red",
      backgroundImage: "linear-gradient(red, blue)",
      backgroundSize: "cover",
      backgroundPosition: "50% 50%",
      backgroundRepeat: "repeat",
      backgroundBlendMode: "multiply",
      mixBlendMode: "screen",
      isolation: "isolate",
      boxShadow: "0 0 1px black",
      color: "red",
      textShadow: "0 0 1px black",
      opacity: 0.5,
      border: "1px solid red",
      borderTopColor: "red",
      display: "flex",
    } as const;
    expect(json(blueprintStyle(style))).toBe(json({ width: 10, display: "flex" }));
  });

  it("leaves the style it was given unchanged", () => {
    const style = { width: 1, color: "red" };
    blueprintStyle(style);
    expect(style).toEqual({ width: 1, color: "red" });
  });
});

describe("blueprintPart", () => {
  it("draws text in the blueprint ink and strips its runs' paint", () => {
    const part: TextPart = { kind: "text", style: { fontSize: 13, color: "red" }, runs: [{ text: "a" }, { text: "b", style: { color: "blue", fontWeight: 700 } }] };
    expect(json(blueprintPart(part))).toBe(json({ kind: "text", style: { fontSize: 13, color: BLUEPRINT_INK }, runs: [{ text: "a" }, { text: "b", style: { fontWeight: 700 } }] }));
  });

  it("keeps a picture as a faint grayscale ghost", () => {
    const part: ImagePart = { kind: "image", src: "https://example.com/a.png", style: { position: "absolute", opacity: 0.8 } };
    expect(json(blueprintPart(part).style)).toBe(json({ position: "absolute", opacity: 0.15, filter: "grayscale(1)" }));
  });

  it("keeps the tiles of a repeated picture", () => {
    const tiles = { backgroundImage: "url(a)", backgroundSize: "auto", backgroundPosition: "0% 0%", backgroundRepeat: "repeat" };
    const part: ImagePart = { kind: "image", src: "a", background: true, style: { position: "absolute", ...tiles } };
    expect(json(blueprintPart(part).style)).toBe(json({ position: "absolute", opacity: 0.15, filter: "grayscale(1)", ...tiles }));
  });

  it("draws a glyph in the blueprint ink", () => {
    const part: IconPart = { kind: "icon", name: "star", size: 24, color: "red", weight: 400, rotation: 0 };
    expect(blueprintPart(part).color).toBe(BLUEPRINT_INK);
  });

  it("returns a slot as it is", () => {
    const part: SlotPart = { kind: "slot", key: "child", context: { axis: "v" } };
    expect(blueprintPart(part)).toBe(part);
  });

  it("keeps a painted surface as a faint ink fill and an unpainted box bare", () => {
    const painted: BoxPart = { kind: "box", style: { width: 4, backgroundColor: "red" }, children: [] };
    const bordered: BoxPart = { kind: "box", style: { border: "1px solid red" }, children: [] };
    const bare: BoxPart = { kind: "box", style: { width: 4, boxShadow: "x" }, children: [] };
    expect(json(blueprintPart(painted).style)).toBe(json({ width: 4, backgroundColor: "rgba(191, 217, 255, 0.12)" }));
    expect(blueprintPart(bordered).style).toEqual({ backgroundColor: "rgba(191, 217, 255, 0.12)" });
    expect(blueprintPart(bare).style).toEqual({ width: 4 });
  });

  it("drops glyph shadows and image tints, and empties a state layer", () => {
    const shadow: BoxPart = { kind: "box", style: {}, children: [], glyphShadow: true };
    const tint: BoxPart = { kind: "box", style: {}, children: [], imageTint: true };
    const layer: BoxPart = { kind: "box", style: { inset: 0, opacity: 0, backgroundColor: "red" }, children: [{ kind: "text", style: {}, runs: [] }], stateLayer: true };
    const kept: BoxPart = { kind: "box", style: { color: "red" }, children: [] };
    const frame: BoxPart = { kind: "box", style: {}, children: [shadow, layer, tint, kept], pressable: true };
    expect(json(blueprintPart(frame))).toBe(json({ kind: "box", style: {}, children: [{ kind: "box", style: { inset: 0 }, children: [] }, { kind: "box", style: {}, children: [] }], pressable: true }));
  });
});

describe("blueprintScreenStyle", () => {
  it("lays blueprint paper with an 8 pt grid over the screen", () => {
    expect(json(blueprintScreenStyle({ width: 390, backgroundColor: "white" }))).toBe(
      json({
        width: 390,
        backgroundColor: BLUEPRINT_PAPER,
        backgroundImage: "linear-gradient(rgba(191, 217, 255, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(191, 217, 255, 0.07) 1px, transparent 1px)",
        backgroundSize: "8px 8px",
        color: BLUEPRINT_INK,
      }),
    );
  });
});

import { describe, expect, it } from "vitest";
import type { BoxPart, ImagePart } from "../../src/index.ts";
import { only, render } from "./render.ts";

describe("image", () => {
  it("is an empty box of its size without a usable image_url", () => {
    expect(render("image", { size: { width: 100, height: 50 } }).children).toEqual([]);
    expect(render("image", { image_url: "not a url" }).children).toEqual([]);
  });

  it("draws the picture in a clip layer that never sizes the block", () => {
    const part = render("image", { image_url: "https://example.com/a.png", size: { width: 100, height: 50 }, semantic_label: "A" });
    expect(part.style).toMatchObject({ width: 100, height: 50, position: "relative" });
    const clip = only(part) as BoxPart;
    expect(clip.style).toMatchObject({ position: "absolute", inset: 0, overflow: "hidden" });
    expect(only(clip)).toMatchObject({ kind: "image", src: "https://example.com/a.png", label: "A", style: { objectFit: "scale-down" } });
  });

  it("tints the picture with a hidden color layer", () => {
    const part = render("image", { image_url: "https://example.com/a.png", color: { color: "#FF0000" } });
    const [picture, layer] = (only(part) as BoxPart).children as [ImagePart, BoxPart];
    expect(picture.hidden).toBeUndefined();
    expect(layer).toMatchObject({ imageTint: true, children: [{ kind: "image", hidden: true }] });
  });
});

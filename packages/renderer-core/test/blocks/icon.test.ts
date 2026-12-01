import { describe, expect, it } from "vitest";
import type { BoxPart, IconPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

describe("icon", () => {
  it("draws a 24 point glyph in the icon theme color, centered and at most its parent's width", () => {
    const part = render("icon", { system_name: "star" });
    expect(part.style).toMatchObject({ width: 24, height: 24, maxWidth: "100%", justifyContent: "center" });
    expect(only(part)).toMatchObject({ kind: "icon", name: "star", size: 24, color: "rgba(0, 0, 0, 0.867)" });
  });

  it("draws each shadow as an unlabeled, blurred copy under the glyph", () => {
    const part = render("icon", { system_name: "star", semantic_label: "Star", shadows: [{ offset_x: 2, blur_radius: 4 }] });
    const [shadow, glyph] = part.children as [BoxPart, IconPart];
    expect(shadow).toMatchObject({ glyphShadow: true, style: { zIndex: -1, transform: "translate(2px, 0px)" } });
    expect((shadow.children[0] as IconPart).label).toBeUndefined();
    expect(glyph.label).toBe("Star");
  });
});

import { describe, expect, it } from "vitest";
import type { BoxPart, IconPart, TextPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

/** The visual (the Material) inside the frame, and its content row. */
const parts = (frame: BoxPart): { material: BoxPart; overlay: BoxPart | undefined; content: BoxPart } => {
  const material = only(frame) as BoxPart;
  const [first, second] = material.children as [BoxPart, BoxPart | undefined];
  return second === undefined ? { material, overlay: undefined, content: first } : { material, overlay: first, content: second };
};

describe("text_button", () => {
  it("is a text variant by default: a padded tap target pressed as one button, the label in primary labelLarge", () => {
    const frame = render("text_button", { text: "Save" });
    expect(frame).toMatchObject({ role: "button", pressable: true });
    expect(frame.ariaDisabled).toBeUndefined();
    expect(frame.style).toMatchObject({ minWidth: "min(64px, 100%)", minHeight: "min(48px, 100%)", justifyContent: "center" });
    const { material, overlay, content } = parts(frame);
    expect(material.style).toMatchObject({ minHeight: "min(40px, 100%)", paddingTop: 8, paddingInlineStart: 12 });
    expect(material.style.backgroundColor).toBeUndefined();
    expect(overlay).toMatchObject({ stateLayer: true, style: { opacity: 0, backgroundColor: "rgba(103, 80, 164, 0.1)" } });
    expect(only(content)).toMatchObject({ kind: "text", runs: [{ text: "Save" }], style: { fontSize: 14, fontWeight: 500, color: "rgb(103, 80, 164)" } });
  });

  it("fills a filled button with primary and draws its label on primary", () => {
    const { material, content } = parts(render("text_button", { text: "Go", variant: "filled" }));
    expect(material.style).toMatchObject({ backgroundColor: "rgb(103, 80, 164)", paddingInlineStart: 24 });
    expect((only(content) as TextPart).style.color).toBe("rgb(255, 255, 255)");
  });

  it("lifts an elevated button with the level 1 shadow and outlines an outlined one", () => {
    expect(parts(render("text_button", { variant: "elevated" })).material.style.boxShadow).toBe(
      "0px 1px 2px 0px rgba(0, 0, 0, 0.3), 0px 1px 3px 1px rgba(0, 0, 0, 0.15)",
    );
    expect(parts(render("text_button", { variant: "outlined" })).material.style.boxShadow).toBe("inset 0 0 0 1px rgb(121, 116, 126)");
  });

  it("draws a disabled button greyed, without a state layer or press target", () => {
    const frame = render("text_button", { text: "No", variant: "filled", is_enabled: false });
    expect(frame).toMatchObject({ role: "button", ariaDisabled: true });
    expect(frame.pressable).toBeUndefined();
    const { material, overlay, content } = parts(frame);
    expect(overlay).toBeUndefined();
    expect(material.style.backgroundColor).toBe("rgba(29, 27, 32, 0.12)");
    expect((only(content) as TextPart).style.color).toBe("rgba(29, 27, 32, 0.38)");
  });

  it("puts an 18 point icon in the foreground color before the label, or after it with icon_alignment end", () => {
    const start = parts(render("text_button", { text: "Add", icon: { system_name: "plus" } })).content;
    const [glyphBox, label] = start.children as [BoxPart, TextPart];
    expect(only(glyphBox)).toMatchObject({ kind: "icon", name: "plus", size: 18, color: "rgb(103, 80, 164)" });
    expect(label.kind).toBe("text");
    const end = parts(render("text_button", { text: "Next", icon: { system_name: "arrow.right" }, icon_alignment: "end" })).content;
    expect((end.children[1] as BoxPart).children[0] as IconPart).toMatchObject({ name: "arrow.right" });
  });

  it("gives a fixed size to the frame, at least the tap target", () => {
    const frame = render("text_button", { size: { width: 120, height: 44 } });
    expect(frame.style).toMatchObject({ width: 120, height: 48 });
    expect(parts(frame).material.style).toMatchObject({ width: 120, height: 44 });
  });

  it("lets style.foreground_color win over foreground_color", () => {
    const { content } = parts(render("text_button", { text: "A", foreground_color: { color: "#00FF00" }, style: { foreground_color: { color: "#FF0000" } } }));
    expect((only(content) as TextPart).style.color).toBe("rgb(255, 0, 0)");
  });
});

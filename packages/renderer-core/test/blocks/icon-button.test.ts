import { describe, expect, it } from "vitest";
import type { BoxPart, IconPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

/** The visual (the Material) of an `icon_button` and its parts: state layer, glyph, border. */
const visualOf = (part: BoxPart): BoxPart => only(part) as BoxPart;
const glyphOf = (part: BoxPart): IconPart => {
  const glyph = visualOf(part).children.find((child) => child.kind === "box" && child.stateLayer !== true && child.children.length > 0) as BoxPart;
  return only(glyph) as IconPart;
};

describe("icon_button", () => {
  it("is a 48 point press target around a 40 point capsule with 8 points of padding and the glyph centered", () => {
    const part = render("icon_button", { system_name: "heart" });
    expect(part).toMatchObject({ pressable: true, style: { width: 48, height: 48, justifyContent: "center", alignItems: "center" } });
    expect(visualOf(part).style).toMatchObject({ width: 40, height: 40, paddingTop: 8, borderStartStartRadius: 9999, justifyContent: "center" });
    expect(glyphOf(part)).toMatchObject({ name: "heart", size: 24, color: "rgb(73, 69, 79)" });
  });

  it("draws a transparent pressed state layer in the foreground at 10%", () => {
    const [layer] = visualOf(render("icon_button", { system_name: "heart" })).children as [BoxPart];
    expect(layer).toMatchObject({ stateLayer: true, style: { position: "absolute", inset: 0, opacity: 0, backgroundColor: "rgba(73, 69, 79, 0.1)" } });
  });

  it("follows the Material 3 table of each variant and selection state", () => {
    expect(visualOf(render("icon_button", { variant: "filled" })).style.backgroundColor).toBe("rgb(103, 80, 164)");
    expect(glyphOf(render("icon_button", { variant: "filled" })).color).toBe("rgb(255, 255, 255)");
    expect(visualOf(render("icon_button", { variant: "filled", is_selected: false })).style.backgroundColor).toBe("rgb(230, 224, 233)");
    expect(visualOf(render("icon_button", { variant: "filled_tonal" })).style.backgroundColor).toBe("rgb(232, 222, 248)");
    expect(glyphOf(render("icon_button", { is_selected: true })).color).toBe("rgb(103, 80, 164)");
    const outlined = visualOf(render("icon_button", { variant: "outlined" }));
    expect(outlined.style.backgroundColor).toBeUndefined();
    expect(outlined.children.at(-1)).toMatchObject({ style: { boxShadow: "inset 0 0 0 1px rgb(121, 116, 126)" } });
    expect(visualOf(render("icon_button", { variant: "outlined", is_selected: true })).style.backgroundColor).toBe("rgb(50, 47, 53)");
  });

  it("takes color and background_color over the variant while enabled", () => {
    const part = render("icon_button", { variant: "filled", color: { color: "#FF0000" }, background_color: { color: "#00FF00" } });
    expect(visualOf(part).style.backgroundColor).toBe("rgb(0, 255, 0)");
    expect(glyphOf(part).color).toBe("rgb(255, 0, 0)");
    expect((visualOf(part).children[0] as BoxPart).style.backgroundColor).toBe("rgba(255, 0, 0, 0.1)");
  });

  it("is no press target and has no state layer while disabled, its glyph and fill in on-surface", () => {
    const part = render("icon_button", { variant: "filled", is_enabled: false, color: { color: "#FF0000" } });
    expect(part.pressable).toBeUndefined();
    expect(visualOf(part).children.some((child) => child.kind === "box" && child.stateLayer === true)).toBe(false);
    expect(visualOf(part).style.backgroundColor).toBe("rgba(29, 27, 32, 0.12)");
    expect(glyphOf(part).color).toBe("rgba(29, 27, 32, 0.38)");
    expect(glyphOf(render("icon_button", { is_enabled: false, disabled_color: { color: "#0000FF" } })).color).toBe("rgb(0, 0, 255)");
  });

  it("shows selected_system_name while selected", () => {
    expect(glyphOf(render("icon_button", { system_name: "heart", selected_system_name: "heart.fill", is_selected: true })).name).toBe("heart.fill");
    expect(glyphOf(render("icon_button", { system_name: "heart", selected_system_name: "heart.fill", is_selected: false })).name).toBe("heart");
  });

  it("takes the tooltip as its title and as the glyph label over semantic_label", () => {
    const part = render("icon_button", { system_name: "trash", tooltip: "Delete", semantic_label: "Bin" });
    expect(part.title).toBe("Delete");
    expect(glyphOf(part).label).toBe("Delete");
    expect(glyphOf(render("icon_button", { system_name: "trash", semantic_label: "Bin" })).label).toBe("Bin");
  });

  it("shrinks the tap target with shrink_wrap and the density on both sizes", () => {
    expect(render("icon_button", { tap_target_size: "shrink_wrap" }).style).toMatchObject({ width: 40, height: 40 });
    const compact = render("icon_button", { visual_density: "compact" });
    expect(compact.style).toMatchObject({ width: 40, height: 40 });
    expect(visualOf(compact).style).toMatchObject({ width: 40, height: 32, paddingTop: 0, paddingInlineStart: 8 });
  });

  it("is a rounded rect with a corner radius and places the glyph by alignment_geometry", () => {
    const visual = visualOf(render("icon_button", { corner_radius: 6, alignment_geometry: "top_start", size: { width: 64, height: 64 } }));
    expect(visual.style).toMatchObject({ width: 64, height: 64, borderEndEndRadius: 6, alignItems: "flex-start", justifyContent: "flex-start" });
  });

  it("fills a tight parent with its visual", () => {
    const visual = visualOf(render("icon_button", {}, { axis: "v", tightW: true, tightH: true }));
    expect(visual.style).toMatchObject({ flex: "1 1 0px", minHeight: 0, alignSelf: "stretch" });
    expect(visual.style.width).toBeUndefined();
  });
});

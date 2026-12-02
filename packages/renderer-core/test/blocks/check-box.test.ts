import { describe, expect, it } from "vitest";
import type { BoxPart, TextPart } from "../../src/index.ts";
import { render } from "./render.ts";

/** The 18 point box of a `check_box` without a title: the last child of the frame. */
const squareOf = (frame: BoxPart): BoxPart => frame.children.at(-1) as BoxPart;
const markOf = (frame: BoxPart): string | undefined => (squareOf(frame).children[0] as BoxPart | undefined)?.style.backgroundImage as string | undefined;

describe("check_box", () => {
  it("is an unchecked 18 point box with a 2 point side, centered in a 48 point press target", () => {
    const part = render("check_box");
    expect(part).toMatchObject({ role: "checkbox", ariaChecked: "false", pressable: true, style: { width: 48, height: 48, justifyContent: "center" } });
    expect(squareOf(part)).toMatchObject({ style: { width: 18, height: 18, borderRadius: 2, boxShadow: "inset 0 0 0 2px rgb(73, 69, 79)" }, children: [] });
  });

  it("fills a checked box with the primary color and draws the check mark in white", () => {
    const part = render("check_box", { is_checked: true });
    expect(part.ariaChecked).toBe("true");
    expect(squareOf(part).style).toMatchObject({ backgroundColor: "rgb(103, 80, 164)" });
    expect(squareOf(part).style.boxShadow).toBeUndefined();
    expect(markOf(part)).toContain(encodeURIComponent("M2.7 8.1L7.2 12.6L15.3 4.5"));
    expect(markOf(part)).toContain(encodeURIComponent("stroke='rgb(255, 255, 255)'"));
  });

  it("is mixed with a dash only when tristate allows a null value", () => {
    const mixed = render("check_box", { is_checked: null, tristate: true });
    expect(mixed.ariaChecked).toBe("mixed");
    expect(markOf(mixed)).toContain(encodeURIComponent("M3.6 9L14.4 9"));
    expect(render("check_box", { is_checked: null }).ariaChecked).toBe("false");
  });

  it("draws a transparent pressed overlay circle of radius 20", () => {
    const [overlay] = render("check_box").children as [BoxPart];
    expect(overlay).toMatchObject({ stateLayer: true, style: { width: 40, height: 40, borderRadius: "50%", opacity: 0, backgroundColor: "rgba(103, 80, 164, 0.1)" } });
    const [checked] = render("check_box", { is_checked: true, active_color: { color: "#FF0000", alpha: 0.5 } }).children as [BoxPart];
    expect(checked.style.backgroundColor).toBe("rgba(255, 0, 0, 0.122)");
  });

  it("paints errors, active_color, check_color and side over the defaults", () => {
    expect(squareOf(render("check_box", { is_error: true })).style.boxShadow).toBe("inset 0 0 0 2px rgb(179, 38, 30)");
    expect(squareOf(render("check_box", { is_checked: true, is_error: true })).style.backgroundColor).toBe("rgb(179, 38, 30)");
    expect(squareOf(render("check_box", { is_checked: true, foreground_color: { color: "#00FF00" } })).style.backgroundColor).toBe("rgb(0, 255, 0)");
    expect(markOf(render("check_box", { is_checked: true, check_color: { color: "#000000" } }))).toContain(encodeURIComponent("stroke='rgb(0, 0, 0)'"));
    expect(squareOf(render("check_box", { side: { width: 3 } })).style.boxShadow).toBe("inset 0 0 0 3px rgb(73, 69, 79)");
  });

  it("is no press target while disabled and says so to assistive technology", () => {
    const part = render("check_box", { is_checked: true, is_enabled: false, active_color: { color: "#FF0000" } });
    expect(part).toMatchObject({ role: "checkbox", ariaDisabled: true });
    expect(part.pressable).toBeUndefined();
    expect(part.children).toHaveLength(1);
    expect(squareOf(part).style.backgroundColor).toBe("rgba(29, 27, 32, 0.38)");
    expect(markOf(part)).toContain(encodeURIComponent("stroke='rgb(254, 247, 255)'"));
  });

  it("shrinks to 40 points with shrink_wrap and by 4 points per density step", () => {
    expect(render("check_box", { tap_target_size: "shrink_wrap" }).style).toMatchObject({ width: 40, height: 40 });
    expect(render("check_box", { visual_density: "compact" }).style).toMatchObject({ width: 40, height: 40 });
  });

  it("lays a title out beside the frame on the control_affinity side and is named by it", () => {
    const part = render("check_box", { title: "Accept" });
    expect(part).toMatchObject({ ariaLabel: "Accept", style: { display: "flex", flexDirection: "row", alignItems: "center" } });
    const [frame, caption] = part.children as [BoxPart, TextPart];
    expect(frame.style).toMatchObject({ width: 48, height: 48 });
    expect(caption).toMatchObject({ kind: "text", style: { fontSize: 14, whiteSpace: "nowrap" }, runs: [{ text: "Accept" }] });
    expect((render("check_box", { title: "Accept", control_affinity: "trailing" }).children[0] as TextPart).kind).toBe("text");
  });

  it("is named by semantic_label over the title and greys the title while disabled", () => {
    const part = render("check_box", { title: "Accept", semantic_label: "Terms", is_enabled: false });
    expect(part.ariaLabel).toBe("Terms");
    expect((part.children[1] as TextPart).style.color).toBe("rgba(29, 27, 32, 0.38)");
  });
});

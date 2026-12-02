import { describe, expect, it } from "vitest";
import type { BoxPart, RenderContext, TextPart } from "../../src/index.ts";
import { render } from "./render.ts";

const cells = (data: Record<string, unknown> = {}, context?: RenderContext): BoxPart[] => render("pin_input", data, context).children as BoxPart[];
/** The characters the cells draw, `""` for an empty cell. */
const glyphs = (data: Record<string, unknown>): string[] =>
  cells(data).map((cell) => ((cell.children[0] as TextPart | undefined)?.runs[0]?.text ?? ""));

describe("pin_input", () => {
  it("draws length cells, default 4 and at least 1, in a relative row", () => {
    const row = render("pin_input");
    expect(row.style).toMatchObject({ position: "relative", display: "flex", flexDirection: "row", gap: 8 });
    expect(row.children).toHaveLength(4);
    expect(cells({ length: 6 })).toHaveLength(6);
    expect(cells({ length: 0 })).toHaveLength(1);
    expect(cells({ length: -3 })).toHaveLength(1);
  });

  it("sizes the cells 48 x 48 with radius 8 and no shrink, else from cell", () => {
    expect(cells()[0]?.style).toMatchObject({ width: 48, height: 48, flexShrink: 0, borderRadius: 8, backgroundColor: "transparent", alignItems: "center", justifyContent: "center" });
    const custom = cells({ cell: { width: 40, height: 56, spacing: 12, corner_radius: 4, background_color: { color: "#EEEEEE" }, border: { color: { color: "#FF0000" }, width: 2 } } });
    expect(custom[0]?.style).toMatchObject({ width: 40, height: 56, borderRadius: 4, backgroundColor: "rgb(238, 238, 238)" });
    expect(custom[0]?.style.boxShadow).toContain("inset");
    expect(render("pin_input", { cell: { spacing: -5 } }).style.gap).toBe(0);
  });

  it("pulls back its overflow past a bounded width, but not on an unbounded or a tight one", () => {
    expect(render("pin_input").style.marginInlineEnd).toBe("max(min(0px, 100% - 216px), -1000 * 100%)");
    expect(render("pin_input", { length: 3, cell: { width: 33.3333, spacing: 7.1111 } }).style.marginInlineEnd).toBe("max(min(0px, 100% - 114.222px), -1000 * 100%)");
    expect(render("pin_input", {}, { axis: "v", hugW: true }).style.marginInlineEnd).toBeUndefined();
    expect(render("pin_input", {}, { axis: "v", tightW: true }).style.marginInlineEnd).toBeUndefined();
  });

  it("keeps digits only on the numeric keyboards, cut to length, and maps the keyboard to the field's inputmode", () => {
    expect(glyphs({ value: "1a2b3c4d5" })).toEqual(["1", "2", "3", "4"]);
    expect(render("pin_input", { value: "1a2" }).pinField).toEqual({ inputMode: "numeric", maxLength: 4, value: "12", enabled: true });
    const field = (keyboard_type: string, value = "ab1") => render("pin_input", { value, config: { keyboard_type } }).pinField;
    expect(field("phone_pad", "1-2")).toMatchObject({ inputMode: "tel", value: "12" });
    expect(field("decimal_pad", "1.2")).toMatchObject({ inputMode: "decimal", value: "12" });
    expect(field("email_address")).toMatchObject({ inputMode: "email", value: "ab1" });
    expect(field("url")).toMatchObject({ inputMode: "url" });
    expect(field("web_search")).toMatchObject({ inputMode: "search" });
    expect(field("text")).toMatchObject({ inputMode: "text", value: "ab1" });
  });

  it("draws the prefilled value in the 17 point primary glyph, masked when secure", () => {
    const [first] = cells({ value: "12" });
    expect(first?.children[0]).toMatchObject({ kind: "text", style: { fontSize: 17, color: "#000000" }, runs: [{ text: "1" }] });
    expect(glyphs({ value: "12" })).toEqual(["1", "2", "", ""]);
    expect(glyphs({ value: "12", config: { is_secure: true } })).toEqual(["●", "●", "", ""]);
    expect(glyphs({ value: "12", config: { is_secure: true, obscuring_character: "*x" } })).toEqual(["*", "*", "", ""]);
    expect(glyphs({ value: "12", config: { is_secure: true, obscuring_character: "" } })).toEqual(["●", "●", "", ""]);
    expect(render("pin_input", { value: "12", config: { is_secure: true } }).pinField?.value).toBe("12");
  });

  it("styles the glyph from style and reports a disabled field", () => {
    const [first] = cells({ value: "1", style: { font_size: 24, foreground_color: { color: "#FF0000" } } });
    expect(first?.children[0]).toMatchObject({ style: { fontSize: 24, color: "rgb(255, 0, 0)" } });
    expect(render("pin_input", { config: { is_enabled: false } }).pinField?.enabled).toBe(false);
  });
});

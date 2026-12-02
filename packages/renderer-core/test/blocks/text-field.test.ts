import { describe, expect, it } from "vitest";
import type { BoxPart, IconPart, RenderContext, TextPart } from "../../src/index.ts";
import { render } from "./render.ts";

type Data = Record<string, unknown>;
const color = (hex: string) => ({ color: hex });
const field = (data: Data = {}, context?: RenderContext): BoxPart => render("text_field", data, context);
const decorated = (decoration: Data, extra: Data = {}): BoxPart => field({ decoration, ...extra });

/** The field's parts: frame → [decorator, subtext?]; decorator → [prefix?, content, suffix?, outline label?]; content → [label space?, input line]. */
const decorator = (frame: BoxPart): BoxPart => frame.children[0] as BoxPart;
const subtext = (frame: BoxPart): BoxPart | undefined => frame.children[1] as BoxPart | undefined;
const content = (frame: BoxPart): BoxPart => decorator(frame).children.find((part) => part.kind === "box" && part.style.flexDirection === "column") as BoxPart;
const inputLine = (frame: BoxPart): BoxPart => content(frame).children.at(-1) as BoxPart;
const mainText = (frame: BoxPart): TextPart => inputLine(frame).children.find((part) => part.kind === "text" && part.style.flex === "1 1 0px") as TextPart;
const textOf = (part: TextPart): string => part.runs.map((entry) => entry.text).join("");

describe("text_field", () => {
  it("fills a bounded width; on an unbounded one it is constraints.min_width (else 0) wide and clips", () => {
    expect(field().style).toMatchObject({ width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "stretch" });
    expect(field({}, { axis: "v", hugW: true }).style).toMatchObject({ width: 0, overflow: "hidden" });
    expect(decorated({ constraints: { min_width: 150 } }, {}).style).toMatchObject({ minWidth: 150 });
    expect(render("text_field", { decoration: { constraints: { min_width: 150 } } }, { axis: "v", hugW: true }).style.width).toBe(150);
    expect(decorated({ constraints: { max_width: 300, min_height: 60, max_height: 120 } }).style).toMatchObject({ maxWidth: 300, minHeight: 60, maxHeight: 120 });
  });

  it("draws the underline variant by default: a 1 #49454F bottom border, content padding 0 / 8, at least 48 tall", () => {
    const frame = field();
    expect(decorator(frame).style).toMatchObject({ minHeight: 48, boxShadow: "inset 0 -1px 0 rgb(73, 69, 79)" });
    expect(content(frame).style).toMatchObject({ alignSelf: "flex-start", paddingTop: 8, paddingBottom: 8, paddingInlineStart: 0, paddingInlineEnd: 0 });
    const dense = decorated({ is_dense: true });
    expect(decorator(dense).style.minHeight).toBeUndefined();
    expect(content(dense).style).toMatchObject({ paddingTop: 4, paddingBottom: 4 });
  });

  it("draws the outline variant: a 1 #79747E border at radius 4, padding 12 / 20 / 12 / 12, the text 4 further in", () => {
    const frame = decorated({ variant: "outline" });
    expect(decorator(frame).style).toMatchObject({ borderRadius: 4, boxShadow: "inset 0 0 0 1px rgb(121, 116, 126)" });
    expect(content(frame).style).toMatchObject({ alignSelf: "center", paddingInlineStart: 12, paddingTop: 20, paddingBottom: 12 });
    expect(inputLine(frame).style).toMatchObject({ paddingInlineStart: 4, paddingInlineEnd: 4 });
    expect(content(decorated({ variant: "outline", content_padding: [{ anchor: "all", constant: -2 }] })).style).toMatchObject({ paddingTop: 0, paddingInlineStart: 0 });
  });

  it("fills a filled field #E6E0E9 with its top corners rounded by the border radius", () => {
    expect(decorator(decorated({ filled: true })).style).toMatchObject({ backgroundColor: "rgb(230, 224, 233)", borderStartStartRadius: 4, borderEndEndRadius: 0 });
    expect(decorator(decorated({ filled: true, fill_color: color("#EEEEEE") })).style.backgroundColor).toBe("rgb(238, 238, 238)");
    expect(decorator(decorated({ filled: true }, { config: { is_enabled: false } })).style.backgroundColor).toBe("rgba(29, 27, 32, 0.04)");
  });

  it("draws each state's border: none, a custom outline, the error border with an error, disabled at 38% (outline 12%)", () => {
    expect(decorator(decorated({ enabled_border: { type: "none" } })).style.boxShadow).toBeUndefined();
    expect(decorator(decorated({ enabled_border: { type: "outline", color: color("#FF0000"), width: 2, corner_radius: 12 } })).style).toMatchObject({
      borderRadius: 12,
      boxShadow: "inset 0 0 0 2px rgb(255, 0, 0)",
    });
    expect(decorator(decorated({ error_text: "Wrong" })).style.boxShadow).toBe("inset 0 -1px 0 rgb(179, 38, 30)");
    expect(decorator(field({ config: { is_enabled: false } })).style.boxShadow).toBe("inset 0 -1px 0 rgba(29, 27, 32, 0.38)");
    expect(decorator(decorated({ variant: "outline" }, { config: { is_enabled: false } })).style.boxShadow).toBe("inset 0 0 0 1px rgba(29, 27, 32, 0.12)");
  });

  it("sizes the input line from min_lines to max_lines lines of the style's line height", () => {
    expect(inputLine(field()).style).toMatchObject({ flex: "0 0 auto", minHeight: 24, maxHeight: 24 });
    expect(inputLine(field({ config: { max_lines: 3, min_lines: 2 } })).style).toMatchObject({ minHeight: 48, maxHeight: 72 });
    expect(inputLine(field({ config: { max_lines: 3 } })).style).toMatchObject({ minHeight: 72, maxHeight: 72 });
    expect(mainText(field({ text: "A", config: { max_lines: 2 } })).style.whiteSpace).toBe("pre-wrap");
    expect(inputLine(field({ style: { height: 2 } })).style).toMatchObject({ minHeight: 32 });
  });

  it("expands to the height with a bounded one, and falls back to one line on an unbounded one", () => {
    const expanded = field({ config: { expands: true } });
    expect(decorator(expanded).style).toMatchObject({ flex: "1 1 0px" });
    expect(decorator(expanded).style.minHeight).toBeUndefined();
    expect(inputLine(expanded).style).toMatchObject({ flex: "1 1 0px", minHeight: 0 });
    expect(inputLine(field({ config: { expands: true } }, { axis: "v", hugH: true })).style).toMatchObject({ minHeight: 24, maxHeight: 24 });
  });

  it("rests the label inside an empty field and floats it at 75% above when there is text or behavior is always", () => {
    const resting = decorated({ label_text: "Name", hint_text: "Your name" });
    expect(textOf(mainText(resting))).toBe("Name");
    expect(content(resting).children[0]).toMatchObject({ style: { height: 16 }, children: [] });
    const floating = decorated({ label_text: "Name" }, { text: "Ann" });
    expect(textOf(mainText(floating))).toBe("Ann");
    expect((content(floating).children[0] as BoxPart).children[0]).toMatchObject({ kind: "text", style: { fontSize: 12, lineHeight: "16px" }, runs: [{ text: "Name" }] });
    expect(textOf(mainText(decorated({ label_text: "Name", floating_label_behavior: "always", hint_text: "Your name" })))).toBe("Your name");
    expect(textOf(mainText(decorated({ label_text: "Name", floating_label_behavior: "never" }, { text: "Ann" })))).toBe("Ann");
  });

  it("puts an outline's floating label on the border at the content start", () => {
    const frame = decorated({ label_text: "Name", variant: "outline" }, { text: "Ann" });
    expect(content(frame).children).toHaveLength(1);
    expect(decorator(frame).children.at(-1)).toMatchObject({ kind: "text", style: { position: "absolute", top: 0, insetInlineStart: 16, transform: "translateY(-50%)" } });
  });

  it("shows the hint only without a label, in #49454F", () => {
    expect(mainText(decorated({ hint_text: "Your name" }))).toMatchObject({ runs: [{ text: "Your name" }], style: { color: "rgb(73, 69, 79)" } });
    expect(textOf(mainText(field()))).toBe("");
  });

  it("draws the text in bodyLarge #1D1B20, obscured per character when is_password", () => {
    expect(mainText(field({ text: "Hello" })).style).toMatchObject({ fontSize: 16, letterSpacing: 0.5, lineHeight: "24px", color: "rgb(29, 27, 32)", textAlign: "start" });
    expect(textOf(mainText(field({ text: "secret", config: { is_password: true } })))).toBe("••••••");
    expect(textOf(mainText(field({ text: "s😀", config: { is_password: true, obscuring_character: "ab" } })))).toBe("aa");
    expect(mainText(field({ text: "Mid", config: { text_alignment: "center" } })).style.textAlign).toBe("center");
  });

  it("puts the error over the helper below, and the counter at the end", () => {
    const helper = subtext(decorated({ helper_text: "Help" }));
    expect(helper).toMatchObject({ style: { gap: 16, paddingTop: 4 }, children: [{ runs: [{ text: "Help" }], style: { fontSize: 12, color: "rgb(73, 69, 79)" } }] });
    const error = subtext(decorated({ error_text: "Wrong", helper_text: "Help" }));
    expect(error?.children).toHaveLength(1);
    expect(error?.children[0]).toMatchObject({ runs: [{ text: "Wrong" }], style: { color: "rgb(179, 38, 30)" } });
    const counter = subtext(decorated({ max_length: 10 }, { text: "Hello" }));
    expect(counter?.children[0]).toMatchObject({ runs: [{ text: "5/10" }], style: { flex: "0 0 auto", marginInlineStart: "auto" } });
    expect(subtext(decorated({ counter_text: "" }))).toBeUndefined();
    expect(subtext(field())).toBeUndefined();
  });

  it("shows prefix and suffix text only with a value, in #49454F", () => {
    expect(inputLine(decorated({ prefix_text: "$", suffix_text: "USD" })).children).toHaveLength(1);
    const affixed = inputLine(decorated({ prefix_text: "$", suffix_text: "USD" }, { text: "12" })).children as TextPart[];
    expect(affixed.map(textOf)).toEqual(["$", "12", "USD"]);
    expect(affixed[0]?.style).toMatchObject({ flex: "0 0 auto", color: "rgb(73, 69, 79)" });
  });

  it("puts the prefix and suffix icons in 48 slots, 24 (dense 18), the suffix in the error color on an error", () => {
    const icons = decorator(decorated({ prefix_icon_name: "person", suffix_icon_name: "xmark", error_text: "Wrong" }));
    const [prefix, , suffix] = icons.children as [BoxPart, BoxPart, BoxPart];
    expect(prefix).toMatchObject({ style: { minWidth: 48, minHeight: 48 }, children: [{ kind: "icon", name: "person", size: 24, color: "rgb(73, 69, 79)" }] });
    expect(suffix.children[0]).toMatchObject({ name: "xmark", color: "rgb(179, 38, 30)" });
    expect((decorator(decorated({ prefix_icon_name: "person", is_dense: true })).children[0] as BoxPart).children[0] as IconPart).toMatchObject({ size: 18 });
  });

  it("dims a disabled field's text, label and icons to #1D1B20 at 38%", () => {
    const disabled = field({ text: "Ann", config: { is_enabled: false }, decoration: { prefix_icon_name: "person" } });
    expect(mainText(disabled).style.color).toBe("rgba(29, 27, 32, 0.38)");
    expect((decorator(disabled).children[0] as BoxPart).children[0]).toMatchObject({ color: "rgba(29, 27, 32, 0.38)" });
  });

  it("never takes input on its own: the line is an input only as an editable anchor", () => {
    expect(mainText(field({ text: "Ann" })).input).toBeUndefined();
  });
});

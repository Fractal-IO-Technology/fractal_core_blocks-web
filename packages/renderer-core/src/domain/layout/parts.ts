import type { Data } from "../block-data.ts";
import type { BoxPart, IconPart, RenderContext, RenderPart, SlotPart, Style, TextPart } from "../render-tree.ts";
import { FONT_WEIGHTS, PRIMARY_COLOR, cssColor, textRunCss } from "../style.ts";
import { num, str } from "../values.ts";

/** The part constructors every block strategy builds its tree with, ported from the Fractal composer's render model (`layout.ts`). */

export const box = (style: Style, parts: readonly RenderPart[] = []): BoxPart => ({ kind: "box", style, children: parts });
export const slot = (key: string, context: RenderContext, index?: number): SlotPart =>
  index === undefined ? { kind: "slot", key, context } : { kind: "slot", key, index, context };
/** A text part; `textStyle` (a contract text style) adds its inline run paint (`textRunCss`). */
export const text = (style: Style, value: string, textStyle?: unknown): TextPart => {
  const run = textRunCss(textStyle);
  return { kind: "text", style, runs: [run === undefined ? { text: value } : { text: value, style: run }] };
};

export function icon(data: Data, defaults: { name?: string; size?: number; color?: string } = {}): IconPart {
  return {
    kind: "icon",
    name: typeof data.system_name === "string" ? data.system_name : (defaults.name ?? "questionmark.folder.fill"),
    size: num(data.icon_size) ?? defaults.size ?? 17,
    color: cssColor(data.color) ?? defaults.color ?? PRIMARY_COLOR,
    weight: FONT_WEIGHTS[str(data.font_weight) ?? "regular"] ?? 400,
    rotation: num(data.rotation_degrees) ?? 0,
  };
}

/** `part` without its `label`: a copy (a shadow, the mirrored half) assistive technology skips. */
export function unlabeledGlyph(part: IconPart): IconPart {
  const { label: _label, ...rest } = part;
  void _label;
  return rest;
}

/** Flutter `IconThemeData.fallback().size`. */
export const ICON_SIZE = 24;
/** The light `ThemeData.iconTheme` color: Flutter `kDefaultIconDarkColor`, `Color(0xDD000000)`. */
export const ICON_COLOR = cssColor({ color: "#000000", alpha: 0xdd / 255 }) ?? PRIMARY_COLOR;

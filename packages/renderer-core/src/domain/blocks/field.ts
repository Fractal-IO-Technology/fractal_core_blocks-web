import type { Data } from "../block-data.ts";
import { nonNegative, TAP_TARGET } from "../layout/metrics.ts";
import { box, ICON_SIZE } from "../layout/parts.ts";
import type { BoxPart, IconPart, PinInputMode, RenderContext, RenderPart, Style, TextPart } from "../render-tree.ts";
import { PRIMARY_COLOR, cssColor, lineLimitCss, paddingCss, resolveEdges, textRunCss, textStyleCss } from "../style.ts";
import type { Edges } from "../style.ts";
import { num, obj, str } from "../values.ts";
import { M3 } from "./material.ts";
import type { Ink } from "./material.ts";
import { TEXT_ALIGNS } from "./text.ts";

/**
 * What the text entry blocks share (contract 2.0: `search` S27, `text_field` S24, `dropdown_menu`
 * S26), ported from the Fractal composer's render model (`layout.ts`, the field family): the Material
 * 3 field inks, the body text styles and their line height, the keyboard modes, and the decorated
 * `text_field` body that a `dropdown_menu` reuses as its anchor.
 */

/** Material 3 baseline light tokens of a text field (`_InputDecoratorDefaultsM3`, flutter/flutter main 66b3ad9). */
export const FIELD_INK = {
  text: M3.onSurface,
  variant: M3.onSurfaceVariant,
  outline: M3.outline,
  error: { color: "#B3261E" },
  fill: M3.surfaceContainerHighest,
} as const satisfies Readonly<Record<string, Ink>>;

/** The disabled text and icon ink of the text entry blocks: M3 `onSurface` at 38%. */
export const DISABLED_INK: Ink = { ...M3.onSurface, alpha: 0.38 };

/** A contract text style's base metrics. */
type BodyStyle = Readonly<{ font_size: number; letter_spacing: number; height: number }>;

/** M3 `bodyLarge` (`typography.dart` 2109): 16, letter spacing 0.5, height 1.5. */
export const BODY_LARGE: BodyStyle = { font_size: 16, letter_spacing: 0.5, height: 1.5 };
/** M3 `bodySmall`: 12, letter spacing 0.4, height 1.33 (the helper line is 15.96). */
const BODY_SMALL: BodyStyle = { font_size: 12, letter_spacing: 0.4, height: 1.33 };

/** `keyboard_type` as a field's `inputmode`; absent or any other keyboard = `text`. */
export const KEYBOARD_INPUT_MODES: Readonly<Partial<Record<string, PinInputMode>>> = {
  number_pad: "numeric",
  phone_pad: "tel",
  decimal_pad: "decimal",
  email_address: "email",
  url: "url",
  web_search: "search",
};

/** `base` under `style`: a style that sets its own line (`height` or the deprecated `line_height`) drops the base height. */
export function fieldTextStyle(base: BodyStyle, style: unknown): Data {
  const own = obj(style);
  const lineSet = own?.height !== undefined || own?.line_height !== undefined;
  return { font_size: base.font_size, letter_spacing: base.letter_spacing, ...(lineSet ? {} : { height: base.height }), ...own };
}

/** The line height of a resolved field style in points, as `textStyleCss` draws it. */
export function fieldLineHeight(style: Data): number {
  const fontSize = num(style.font_size) ?? BODY_LARGE.font_size;
  const height = num(style.height);
  if (height !== undefined && height > 0) return Math.round(fontSize * height * 1000) / 1000;
  const lineHeight = num(style.line_height);
  return Math.round((fontSize * 1.2 + Math.max(0, (lineHeight ?? fontSize) - fontSize)) * 1000) / 1000;
}

/** A `text_field` model used as another block's anchor (`dropdown_menu`): its own icon slots instead of the field's. */
export interface FieldAnchor {
  readonly prefix?: BoxPart;
  readonly suffix?: BoxPart;
  /** The text line takes input (`TextPart.input`): a `dropdown_menu` with `request_focus_on_tap`. */
  readonly editable?: boolean;
}

/** The column every field frame is: the decorated container, then the subtext row. */
export function fieldFrame(placement: Style, parts: readonly RenderPart[]): BoxPart {
  return box({ ...placement, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "stretch" }, parts);
}

/**
 * The body of a `text_field` (S24): the decorated container (border, fill, minimum height, prefix /
 * suffix icon slots, the content), then the subtext row (helper or error, counter) when there is
 * one. With an `anchor` the anchor's slots replace the field's icons. The frame around them is the
 * caller's (`fieldFrame`).
 */
export function decoratedField(data: Data, context: RenderContext, anchor?: FieldAnchor): RenderPart[] {
  const decoration = obj(data.decoration) ?? {};
  const config = obj(data.config) ?? {};
  const value = typeof data.text === "string" ? data.text : "";
  const label = str(decoration.label_text);
  const hint = str(decoration.hint_text);
  const behavior = str(decoration.floating_label_behavior);
  const error = str(decoration.error_text);
  const enabled = config.is_enabled !== false;
  const dense = decoration.is_dense === true;
  const filled = decoration.filled === true;
  const ink = (normal: Ink, onError?: Ink): Ink => (!enabled ? DISABLED_INK : error !== undefined && onError !== undefined ? onError : normal);

  // The state's border: disabled wins over error (Flutter `_getDefaultBorder`).
  const state = obj(!enabled ? decoration.disabled_border : error !== undefined ? decoration.error_border : decoration.enabled_border);
  const variant = decoration.variant === "outline" ? "outline" : "underline";
  const borderType = str(state?.type) ?? variant;
  const isOutline = borderType === "outline";
  const borderInk: Ink = !enabled
    ? { ...M3.onSurface, alpha: isOutline ? 0.12 : 0.38 }
    : error !== undefined
      ? FIELD_INK.error
      : isOutline
        ? FIELD_INK.outline
        : FIELD_INK.variant;
  const borderColor = cssColor(state?.color) ?? cssColor(borderInk);
  const borderWidth = Math.max(0, num(state?.width) ?? 1);
  const radius = Math.max(0, num(state?.corner_radius) ?? 4);
  const border =
    borderType === "none" || borderWidth === 0
      ? undefined
      : isOutline
        ? `inset 0 0 0 ${String(borderWidth)}px ${String(borderColor)}`
        : `inset 0 -${String(borderWidth)}px 0 ${String(borderColor)}`;
  const fillColor = filled ? (cssColor(decoration.fill_color) ?? cssColor(enabled ? FIELD_INK.fill : { ...M3.onSurface, alpha: 0.04 })) : undefined;
  const corners: Style = isOutline
    ? { borderRadius: radius }
    : filled
      ? { borderStartStartRadius: radius, borderStartEndRadius: radius, borderEndStartRadius: 0, borderEndEndRadius: 0 }
      : {};

  const padding = contentPadding(decoration, isOutline, filled, dense);
  const extra = isOutline || filled ? 4 : 0;

  // `expands` needs a bounded height (Flutter throws on an unbounded one): fall back to one line.
  const expands = config.expands === true && context.hugH !== true;
  const style = fieldTextStyle(BODY_LARGE, data.style);
  const line = fieldLineHeight(style);
  const maxLines = expands ? undefined : Math.max(1, Math.floor(num(config.max_lines) ?? 1));
  const minLines = expands ? undefined : Math.min(Math.max(1, Math.floor(num(config.min_lines) ?? maxLines ?? 1)), maxLines ?? Infinity);
  const singleLine = maxLines === 1;

  const floats = label !== undefined && behavior !== "never" && (behavior === "always" || value !== "");
  const mask = [...(str(config.obscuring_character) ?? "•")][0] ?? "•";
  const obscured = config.is_password === true ? mask.repeat([...value].length) : value;
  const textAlign = TEXT_ALIGNS[str(config.text_alignment) ?? "start"] ?? "start";
  const lineCss = (lineHeight: number): Style => ({
    lineHeight: `${String(lineHeight)}px`,
    whiteSpace: singleLine ? "pre" : "pre-wrap",
    overflowWrap: "break-word",
  });
  const mainCss: Style = { ...lineCss(line), flex: "1 1 0px", minWidth: 0, overflow: "hidden", textAlign };
  const labelStyle = fieldTextStyle(BODY_LARGE, decoration.label_style);
  const drawn: TextPart =
    value !== ""
      ? run(style, ink(FIELD_INK.text), obscured, mainCss)
      : label !== undefined && !floats
        ? run(labelStyle, ink(FIELD_INK.variant, FIELD_INK.error), label, mainCss)
        : run(fieldTextStyle(BODY_LARGE, decoration.hint_style), ink(FIELD_INK.variant), hint === undefined || (label !== undefined && !floats) ? "" : hint, mainCss);
  const main: TextPart =
    anchor?.editable === true ? { ...drawn, input: { value, placeholder: value === "" ? drawn.runs.map((part) => part.text).join("") : "", enabled } } : drawn;

  // Prefix / suffix text show when focused or not empty: statically, with a value.
  const affixText = (key: "prefix" | "suffix"): TextPart[] => {
    const content = str(decoration[`${key}_text`]);
    if (content === undefined || value === "") return [];
    return [run({ ...style, ...obj(decoration[`${key}_style`]) }, ink(FIELD_INK.variant), content, { ...lineCss(line), flex: "0 0 auto" })];
  };
  const inputLine = box(
    {
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      overflow: "hidden",
      ...(expands ? { flex: "1 1 0px", minHeight: 0 } : { flex: "0 0 auto", minHeight: (minLines ?? 1) * line, maxHeight: (maxLines ?? 1) * line }),
      ...(extra > 0 ? { paddingInlineStart: extra, paddingInlineEnd: extra } : {}),
    },
    [...affixText("prefix"), main, ...affixText("suffix")],
  );

  const floatingStyle = fieldTextStyle(BODY_LARGE, decoration.floating_label_style ?? decoration.label_style);
  const floatingLabel = (extraCss: Style): TextPart | undefined =>
    floats && label !== undefined
      ? run(
          { ...floatingStyle, font_size: (num(floatingStyle.font_size) ?? BODY_LARGE.font_size) * 0.75 },
          ink(FIELD_INK.variant, FIELD_INK.error),
          label,
          { lineHeight: "16px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", ...extraCss },
        )
      : undefined;
  // Floating-label space: 4 + 0.75 × 16 = 16 on a non-outline border with a label (`input_decorator.dart` 2594).
  const space =
    label !== undefined && !isOutline
      ? box(
          { flex: "0 0 auto", height: 16, display: "flex", ...(extra > 0 ? { paddingInlineStart: extra, paddingInlineEnd: extra } : {}) },
          [floatingLabel({ flex: "1 1 0px", minWidth: 0 })].filter((part) => part !== undefined),
        )
      : undefined;
  const outlineLabel = isOutline
    ? floatingLabel({ position: "absolute", top: 0, insetInlineStart: padding.start + extra, transform: "translateY(-50%)", maxWidth: "100%" })
    : undefined;

  const content = box(
    {
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      flex: "1 1 0px",
      minWidth: 0,
      alignSelf: expands ? "stretch" : isOutline ? "center" : "flex-start",
      ...paddingCss(padding),
    },
    space === undefined ? [inputLine] : [space, inputLine],
  );

  const iconSize = dense ? 18 : ICON_SIZE;
  const iconSlot = (key: "prefix" | "suffix"): BoxPart[] => {
    const name = str(decoration[`${key}_icon_name`]);
    if (name === undefined) return [];
    const color = cssColor(key === "suffix" ? ink(FIELD_INK.variant, FIELD_INK.error) : ink(FIELD_INK.variant)) ?? PRIMARY_COLOR;
    const glyph: IconPart = { kind: "icon", name, size: iconSize, color, weight: 400, rotation: 0 };
    return [box({ flex: "0 0 auto", minWidth: TAP_TARGET, minHeight: TAP_TARGET, display: "flex", alignItems: "center", justifyContent: "center" }, [glyph])];
  };
  const anchorSlot = (part: BoxPart | undefined): BoxPart[] => (part === undefined ? [] : [part]);

  const decorator = box(
    {
      boxSizing: "border-box",
      position: "relative",
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      ...(expands ? { flex: "1 1 0px" } : { flex: "0 0 auto" }),
      ...(dense || expands ? {} : { minHeight: TAP_TARGET }),
      ...corners,
      ...(fillColor === undefined ? {} : { backgroundColor: fillColor }),
      ...(border === undefined ? {} : { boxShadow: border }),
    },
    [
      ...(anchor === undefined ? iconSlot("prefix") : anchorSlot(anchor.prefix)),
      content,
      ...(anchor === undefined ? iconSlot("suffix") : anchorSlot(anchor.suffix)),
      ...(outlineLabel === undefined ? [] : [outlineLabel]),
    ],
  );

  const subtext = subtextRow(decoration, value, enabled, error, ink);
  return subtext === undefined ? [decorator] : [decorator, subtext];
}

/**
 * The content padding per variant and density (start / top / end / bottom): outline 12 / 20 / 12 /
 * 12, dense 12 / 16 / 12 / 8; filled 12 / 8 / 12 / 8, dense 12 / 4 / 12 / 4; underline 0 / 8 / 0 /
 * 8, dense 0 / 4 / 0 / 4. `content_padding` replaces it (a negative constant counts as 0).
 */
function contentPadding(decoration: Data, isOutline: boolean, filled: boolean, dense: boolean): Edges {
  const custom = resolveEdges(decoration.content_padding);
  if (custom !== undefined) return nonNegative(custom);
  if (isOutline) return dense ? { start: 12, top: 16, end: 12, bottom: 8 } : { start: 12, top: 20, end: 12, bottom: 12 };
  if (filled) return dense ? { start: 12, top: 4, end: 12, bottom: 4 } : { start: 12, top: 8, end: 12, bottom: 8 };
  return dense ? { start: 0, top: 4, end: 0, bottom: 4 } : { start: 0, top: 8, end: 0, bottom: 8 };
}

/** The subtext row, 4 below the container: the error replaces the helper; the counter (`counter_text`, else `max_length`) sits at the end. */
function subtextRow(decoration: Data, value: string, enabled: boolean, error: string | undefined, ink: (normal: Ink) => Ink): BoxPart | undefined {
  const subtextStyle = (own: unknown): Data => fieldTextStyle(BODY_SMALL, own);
  const supporting: TextPart[] = [];
  const helper = str(decoration.helper_text);
  if (error !== undefined) {
    supporting.push(
      run(subtextStyle(decoration.error_style), enabled ? FIELD_INK.error : DISABLED_INK, error, {
        flex: "1 1 0px",
        minWidth: 0,
        ...lineLimitCss(Math.max(1, num(decoration.error_max_lines) ?? 1)),
      }),
    );
  } else if (helper !== undefined) {
    supporting.push(
      run(subtextStyle(decoration.helper_style), ink(FIELD_INK.variant), helper, {
        flex: "1 1 0px",
        minWidth: 0,
        ...lineLimitCss(Math.max(1, num(decoration.helper_max_lines) ?? 1)),
      }),
    );
  }
  const maxLength = num(decoration.max_length);
  const counter =
    typeof decoration.counter_text === "string" ? decoration.counter_text : maxLength === undefined ? undefined : `${String([...value].length)}/${String(maxLength)}`;
  if (counter !== undefined && counter !== "") {
    supporting.push(run(subtextStyle(decoration.counter_style ?? decoration.helper_style), ink(FIELD_INK.variant), counter, { flex: "0 0 auto", marginInlineStart: "auto" }));
  }
  return supporting.length === 0 ? undefined : box({ display: "flex", flexDirection: "row", gap: 16, paddingTop: 4, flex: "0 0 auto" }, supporting);
}

/** One run of field text: `textStyle` over bodyLarge in `color`, with its inline paint, plus `extraCss`. */
function run(textStyle: Data, color: Ink, content: string, extraCss: Style = {}): TextPart {
  const paint = textRunCss(textStyle);
  return {
    kind: "text",
    style: { ...textStyleCss(textStyle, { fontSize: BODY_LARGE.font_size, color: cssColor(color) }), ...extraCss },
    runs: [{ text: content, ...(paint === undefined ? {} : { style: paint }) }],
  };
}

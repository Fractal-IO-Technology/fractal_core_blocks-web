import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { NO_FILL, sizeOf } from "../layout/fill.ts";
import { keepExact, withinParent } from "../layout/parent.ts";
import { box } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { Fill, Style } from "../render-tree.ts";
import { PRIMARY_COLOR, alignmentOf, flexAlign, iosLines, isAlignment, textRunCss, textStyleCss } from "../style.ts";
import { num, obj, str } from "../values.ts";

/**
 * Contract 2.0 `text` (Flutter `Text`): never greedy, it hugs its lines. The `alignment_geometry`
 * extension fills each bounded axis (the glyphs are placed there, as a `container` with an
 * alignment); a `size` axis is exact and never fills.
 */
function textFill(data: Data): Fill {
  if (!isAlignment(data.alignment_geometry)) return NO_FILL;
  const size = sizeOf(data);
  return { w: size.width === undefined, h: size.height === undefined };
}

/**
 * Contract 2.0 `text`, following Flutter `Text` / `RenderParagraph`: laid out with the constraints it
 * receives, never greedy (`textFill`). Under loose constraints it hugs its lines: the natural
 * single-line width, clamped to the width it gets (where it wraps); a tight box forces it, and the
 * glyph run spans the box so `text_alignment` (default `start`; `left`, `right`, `justify` too) places
 * the lines in it, text at the top. Defaults: `style` font size 14, `soft_wrap` true, `overflow`
 * clip, no `max_lines` (`textLinesCss`). Extensions kept: `alignment_geometry` fills each bounded axis
 * and places the glyph run there; `size` is an exact width / height. `config.text_height_behavior`
 * trims the extra leading of `style.height` (`LEADING_TRIM`); `style.background_color` paints behind
 * the glyphs (`textRunCss`). `text_scaler` multiplies the font size.
 *
 * Web deviations: `config.text_width_basis: longest_line` lays out as `parent` (CSS cannot shrink a
 * wrapped box to its longest line without measuring; identical while the text fits on one line);
 * `config.semantics_identifier` and `semantics_label` are inert (no semantics tree). `alignment`,
 * `padding`, `margin`, the backgrounds, `shape`, `corner_radius`, `fixed_size` and
 * `foreground_color` are deprecated and ignored.
 */
export const textRenderer: BlockRenderer = {
  type: "text",
  layout: { fill: textFill },
  render(data, context, fill) {
    const config = obj(data.config) ?? {};
    const size = sizeOf(data);
    const aligned = isAlignment(data.alignment_geometry);
    const alignment = alignmentOf(data.alignment_geometry);
    const behavior = obj(config.text_height_behavior);
    const leading = num(obj(data.style)?.height) !== undefined;
    const run = textRunCss(data.style);
    const scale = num(config.text_scaler) ?? 1;
    // iOS draws a text's own `size` as an exact box, never limited by the parent.
    const placed = keepExact(withinParent(sizing(fill, context, { width: size.width, height: size.height }), context), size);
    return box(
      {
        ...placed,
        display: "flex",
        flexDirection: "column",
        alignItems: aligned ? flexAlign(alignment.h) : "stretch",
        justifyContent: aligned ? flexAlign(alignment.v) : "flex-start",
      },
      [
        {
          kind: "text",
          style: {
            ...textStyleCss(data.style, { fontSize: 14, color: PRIMARY_COLOR, scale }),
            textAlign: TEXT_ALIGNS[str(data.text_alignment) ?? "start"] ?? "start",
            overflowWrap: "break-word",
            maxWidth: "100%",
            ...(config.text_direction === "rtl" ? { direction: "rtl" } : {}),
            ...textLinesCss(config),
            ...iosLineCss(data.style, (num(obj(data.style)?.font_size) ?? 14) * scale),
            ...(leading && behavior?.apply_height_to_first_ascent === false ? { marginTop: LEADING_TRIM } : {}),
            ...(leading && behavior?.apply_height_to_last_descent === false ? { marginBottom: LEADING_TRIM } : {}),
          },
          runs: [{ text: typeof data.text === "string" ? data.text : "No text", ...(run === undefined ? {} : { style: run }) }],
        },
      ],
    );
  },
};

/** `text_alignment` as CSS (Flutter `TextAlign`): `start` / `end` follow the direction, `left` / `right` do not. */
export const TEXT_ALIGNS: Readonly<Partial<Record<string, NonNullable<Style["textAlign"]>>>> = {
  start: "start",
  end: "end",
  center: "center",
  left: "left",
  right: "right",
  justify: "justify",
};

/**
 * The extra leading `style.height` adds above the first line or below the last, removed by
 * `text_height_behavior` (Flutter `applyHeightToFirstAscent` / `applyHeightToLastDescent` false).
 * Web approximation: half of (the line height − the font's own 1.2 em line), CSS splits it evenly.
 */
const LEADING_TRIM = "calc((1.2em - 1lh) / 2)";

/**
 * The height of a text's lines as iOS lays them out. iOS adds the extra spacing between lines only,
 * so the first line's half and the last line's half come off; a one-line text is the font's line
 * height rounded up to 1/3pt (the 3x pixel grid). Any text, of any number of lines, rounds up to
 * 1/3pt too (Chrome 129+; older browsers keep the minimum).
 */
function iosLineCss(style: unknown, fontSize: number): Style {
  const lines = iosLines(style, fontSize);
  return {
    height: "calc-size(auto, round(up, size, calc(1px / 3)))",
    ...(lines === undefined
      ? {}
      : {
          minHeight: Math.ceil(lines.natural * 3 - 1e-6) / 3 + lines.extra,
          ...(lines.extra > 0 ? { marginTop: -lines.extra / 2, marginBottom: -lines.extra / 2 } : {}),
        }),
  };
}

/**
 * How the glyph run of a `text` breaks and truncates (Flutter `RenderParagraph`): `soft_wrap` true
 * (default) wraps at spaces and keeps line breaks; false keeps one line per hard line, laid out
 * unbounded and cut at the box's width (`clip`, the default overflow). `max_lines` limits the lines:
 * `clip` cuts without an ellipsis, `ellipsis` adds "…" (one line: at the cut, more: CSS line clamp),
 * `visible` keeps the box at those lines and paints the rest outside. Web deviation: `fade` clips
 * like `clip`; a CSS mask would also fade text that fits.
 */
function textLinesCss(config: Data): Style {
  const softWrap = config.soft_wrap !== false;
  const overflow = str(config.overflow) ?? "clip";
  const maxLines = num(config.max_lines);
  const lines = maxLines !== undefined && Number.isInteger(maxLines) && maxLines >= 1 ? maxLines : undefined;
  const cut: Style = { overflow: overflow === "visible" ? "visible" : "hidden" };
  if (overflow === "ellipsis" && (!softWrap || lines === 1)) {
    // `pre`, not `nowrap`: iOS keeps every space (a double or a trailing one takes room in the width);
    // a line break past the first line is clipped.
    return { whiteSpace: "pre", overflow: "hidden", textOverflow: "ellipsis", maxHeight: `round(up, ${lines ?? 1}lh, calc(1px / 3))` };
  }
  if (overflow === "ellipsis" && lines !== undefined) {
    return { whiteSpace: "pre-wrap", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden" };
  }
  // iOS rounds the clipped height up to 1/3pt, as it does any text's.
  if (lines !== undefined) return { whiteSpace: softWrap ? "pre-wrap" : "pre", maxHeight: `round(up, ${lines}lh, calc(1px / 3))`, ...cut };
  return softWrap ? { whiteSpace: "pre-wrap" } : { whiteSpace: "pre", ...cut };
}

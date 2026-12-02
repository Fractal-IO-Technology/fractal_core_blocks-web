import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { cornerRadiiCss } from "../layout/corners.ts";
import { atLeastZero } from "../layout/metrics.ts";
import { withinParent } from "../layout/parent.ts";
import { box, slot } from "../layout/parts.ts";
import { FIXED, sizing } from "../layout/sizing.ts";
import { percent } from "../layout/units.ts";
import type { BoxPart, Fill, Style } from "../render-tree.ts";
import { PRIMARY_COLOR, cssColor } from "../style.ts";
import { num, obj, str } from "../values.ts";

/**
 * Contract 2.0 `stat_progress_track`, following Flutter's determinate `LinearProgressIndicator` (S34
 * with its verified defaults, source corrections and D1–D12); the label `child` is S6 parity only.
 *
 * - The frame (the block) fills a bounded width and is 0 wide on an unbounded one (S16; Flutter
 *   throws), `size.height` tall (minHeight, default 4, <= 0 counts as 0, D8) clamped by the parent
 *   (a tight parent forces it). `size.width` is ignored (D5).
 * - The bar (progress bar semantics, D10) paints, in order: the track, the stop dot, the fill, each
 *   its own rounded box (Flutter draws one RRect per segment and clips nothing): CSS scales radii
 *   that do not fit down the same way. `fill_fraction` is clamped to 0…1, absent 0 (D7); the fill is
 *   drawn only above 0. With `year_2023` true (the default, D1) the track spans the bar and no radius
 *   applies; false gives the radius 2, the stop dot (radius min(`stop_indicator_radius`, h / 2),
 *   centered h / 2 from the end, so in an h × h square at the end) and the track starting at the fill
 *   end + `track_gap` × min(value, 0.01) / 0.01, not drawn at 1. Logical insets and radii mirror the
 *   segments in RTL (Flutter draws them at `(1 − end) × width`).
 * - The label (D4) is a layer over the bar, outside the progress bar element: the child at its
 *   natural size (unbounded), vertically centered (it may overflow the track). Fill 0: centered,
 *   never before the start (`safe center` = max((W − L) / 2, 0)). Otherwise a line box as wide as the
 *   fill holds a 0 × 0 spacer and the label as an inline block with 8 margins: it stays on the first
 *   line at x = 8 when 8 + L + 8 fits the fill, else it wraps to the second line, whose hanging
 *   indent is the fill width, so x = fill + 8. The start margin is `min(8px, 1000 × fill)`, 0 in a
 *   0-wide track (the label stays at the start). The line box's `line-height: 0` and the top-aligned
 *   spacer keep the first line 0 tall, so both cases are centered the same.
 * - `events` and the other common keys are ignored (D12).
 */
export const progressTrackRenderer: BlockRenderer = {
  type: "stat_progress_track",
  // Fills a bounded width, hugs its height.
  layout: { fill: () => ({ w: true, h: false }) },
  render(data, context) {
    const value = Math.max(0, Math.min(1, num(data.fill_fraction) ?? 0));
    const height = Math.max(0, num(obj(data.size)?.height) ?? 4);
    const placed = withinParent(sizing(FILLS_WIDTH, context, { height }), context);
    if (context.hugW === true) placed.width = 0;
    return box({ ...placed, position: "relative", boxSizing: "border-box" }, [progressBar(data, value), ...label(data, value)]);
  },
};

/** The frame's fill whatever the context: a bounded width (S16). */
const FILLS_WIDTH: Fill = { w: true, h: false };

/** `_LinearProgressIndicatorDefaultsM3(Year2023)` (S34 Verified defaults): primary and secondaryContainer. */
const PROGRESS_FILL = cssColor({ color: "#6750A4" }) ?? PRIMARY_COLOR;
const PROGRESS_TRACK = cssColor({ color: "#E8DEF8" }) ?? PRIMARY_COLOR;


/** The bar: the track, the stop dot and the fill (in paint order), with progress bar semantics. */
function progressBar(data: Data, value: number): BoxPart {
  const year2023 = data.year_2023 !== false;
  const radius = cornerRadiiCss(data, "rect", year2023 ? 0 : 2);
  const at = percent(value);
  const gap = year2023 ? 0 : (atLeastZero(data.track_gap) ?? 4);
  const ramp = gap * (Math.min(value, 0.01) / 0.01);
  const segment = (style: Style): BoxPart => box({ position: "absolute", top: 0, bottom: 0, ...radius, ...style });
  const trackSegment =
    gap > 0 && value >= 1
      ? []
      : [segment({ insetInlineStart: gap > 0 && value > 0 ? `calc(${at} + ${Math.round(ramp * 1000) / 1000}px)` : 0, insetInlineEnd: 0, backgroundColor: cssColor(data.background_color) ?? PROGRESS_TRACK })];
  const dotRadius = year2023 ? 0 : (atLeastZero(data.stop_indicator_radius) ?? 2);
  const dot =
    dotRadius > 0
      ? [
          box({ position: "absolute", top: 0, bottom: 0, insetInlineEnd: 0, aspectRatio: "1", display: "flex", alignItems: "center", justifyContent: "center" }, [
            box({ flex: "none", width: `min(${2 * dotRadius}px, 100%)`, height: `min(${2 * dotRadius}px, 100%)`, borderRadius: "50%", backgroundColor: cssColor(data.stop_indicator_color) ?? PROGRESS_FILL }),
          ]),
        ]
      : [];
  const fillSegment = value > 0 ? [segment({ insetInlineStart: 0, width: at, backgroundColor: cssColor(data.fill_color) ?? PROGRESS_FILL })] : [];
  const now = Math.round(value * 100);
  const semanticsLabel = str(data.semantics_label);
  return {
    ...box({ position: "absolute", inset: 0 }, [...trackSegment, ...dot, ...fillSegment]),
    role: "progressbar",
    ariaValue: { min: 0, max: 100, now, text: str(data.semantics_value) ?? String(now) },
    ...(semanticsLabel === undefined ? {} : { ariaLabel: semanticsLabel }),
  };
}

/** The label layer over the bar (D4): centered at fill 0, else after the fill or inside it when it fits. */
function label(data: Data, value: number): BoxPart[] {
  if (data.child === undefined) return [];
  if (value === 0) return [box({ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "safe center" }, [slot("child", FIXED)])];
  return [
    box({ position: "absolute", inset: 0, display: "flex", alignItems: "center" }, [
      box({ flex: "none", width: percent(value), lineHeight: 0, whiteSpace: "normal", textAlign: "start", textIndent: "100% hanging" }, [
        box({ display: "inline-block", verticalAlign: "top", width: 0, height: 0 }),
        box(
          { display: "inline-block", verticalAlign: "top", width: "max-content", lineHeight: "normal", textIndent: 0, marginInlineStart: "min(8px, 100% * 1000)", marginInlineEnd: 8 },
          [slot("child", FIXED)],
        ),
      ]),
    ]),
  ];
}

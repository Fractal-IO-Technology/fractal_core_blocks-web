import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { elevationShadowCss, tintOpacity } from "../layout/elevation.ts";
import { OUTLINE_VARIANT, atLeastZero, nonNegative } from "../layout/metrics.ts";
import { withinParent } from "../layout/parent.ts";
import { box, slot } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { BoxPart, Fill, RenderPart, TextPart } from "../render-tree.ts";
import { boxPaintCss, cssColor, paddingCss, resolveEdges, textRunCss, textStyleCss } from "../style.ts";
import type { Edges } from "../style.ts";
import { obj, str } from "../values.ts";
import { M3 } from "./material.ts";

/**
 * Contract 2.0 `alert_banner`, following Flutter `MaterialBanner` with `_BannerDefaultsM3` (S33 with
 * its verified defaults, source corrections and D4–D13). Three boxes, as Flutter's tree:
 *
 * - The frame (the block) carries `margin` as padding (absent = bottom 10 above elevation 0, else 0).
 *   It fills a bounded width and is 0 wide on an unbounded one (D8).
 * - The Material, filling the frame (a forced height too): the fill (`background_color`, default `#F7F2FA`) with the `surface_tint_color`
 *   overlay folded in at the elevation's opacity (only when set: the default is transparent), the
 *   elevation shadow above 0 (`shadow_color`, default `#000000`; the CSS Material 3 level, gap
 *   declared as for `card`, D12), holding the natural-height Column; at elevation 0 the 1 px
 *   `divider_color` (`#CAC4D0`) line is laid over the Column's last pixel (no layout height).
 * - The row inside `padding` (absent = start 16, top 2 in the single-row layout, which is exactly one
 *   action without `force_actions_below`, or no actions at all, D7; else 16 / 24 / 16 / 4), its
 *   children centered vertically: the `leading` (natural width, inside `leading_padding`, default end
 *   16), the content box taking the rest (a tight width, an unbounded height), and in the single-row
 *   layout the action bar. Otherwise the bar sits under the row.
 *
 * Content: `content` wins (D4), its `text` taking `content_text_style` for the fields it leaves out
 * (`slotDefaults`, D5); else one paragraph of `regular_text` then `emphasized_text` (w600) in the
 * style, start-aligned, soft wrap; nothing = an empty content box, 0 tall. `content_text_style` keeps
 * bodyMedium (14, w400, 0.25, 1.43, `#1D1B20`) for the fields it leaves out (D6).
 *
 * Action bar (Flutter `ConstrainedBox` → `Padding` 8 → `Align(centerEnd)` → `OverflowBar`): at least
 * `min_action_bar_height` (52) tall, the actions loose, 8 apart, centered on the tallest, the row of
 * them at the end. Under the content, as `OverflowBar`: one row when the actions' total width fits
 * the bar's inner width, else all of them one per line with no gap, each placed by
 * `overflow_alignment` (default end) within that width. The single-row bar is one line (its width is
 * unbounded). The 1.5 text scale clamp is a no-op on web (the page has no ambient text scale). No
 * semantics of its own, `events` and the deprecated common keys ignored (D9, D10).
 */
export const alertBannerRenderer: BlockRenderer = {
  type: "alert_banner",
  // Fills a bounded width, hugs its height.
  layout: { fill: () => ({ w: true, h: false }) },
  render(data, context) {
    const actions = Array.isArray(data.actions) ? data.actions : [];
    // D7: no actions = the single-row layout, also with `force_actions_below`.
    const single = actions.length === 0 || (actions.length === 1 && data.force_actions_below !== true);
    const elevation = atLeastZero(data.elevation) ?? 0;
    const margin = edgesOr(data.margin, { top: 0, bottom: elevation > 0 ? 10 : 0, start: 0, end: 0 });
    const placed = withinParent(sizing(FILLS_WIDTH, context), context);
    if (context.hugW === true) placed.width = 0;
    return box({ ...placed, boxSizing: "border-box", display: "flex", flexDirection: "column", ...paddingCss(margin) }, [
      surface(data, elevation, single, actions.length),
    ]);
  },
};

/** The frame's fill whatever the context: a bounded width (D8). */
const FILLS_WIDTH: Fill = { w: true, h: false };

/** `_BannerDefaultsM3.contentTextStyle`: bodyMedium in onSurface (S33 Verified defaults, ty 2110). */
const BANNER_TEXT: Data = { font_size: 14, font_weight: "regular", letter_spacing: 0.25, height: 1.43, foreground_color: M3.onSurface };
/** `overflow_alignment` as the stacked actions' `justify-content`; absent or unknown = end. */
const BANNER_JUSTIFY: Partial<Record<string, string>> = { start: "flex-start", center: "center", end: "flex-end" };

/** A padding list resolved with its negative constants as 0, else `fallback` (S10, S33 D11). */
function edgesOr(value: unknown, fallback: Edges): Edges {
  const resolved = resolveEdges(value);
  return resolved === undefined ? fallback : nonNegative(resolved);
}

/**
 * The Material: the fill with the tint folded in and the elevation shadow, filling the frame, over
 * the natural-height Column (the row, the action bar below it, the divider at elevation 0).
 */
function surface(data: Data, elevation: number, single: boolean, actionCount: number): BoxPart {
  const tint = data.surface_tint_color === undefined ? 0 : tintOpacity(elevation);
  const paint = boxPaintCss({ color: data.background_color ?? M3.surfaceContainerLow, overlays: tint > 0 ? [{ color: data.surface_tint_color, opacity: tint }] : [] });
  const shadow = elevationShadowCss(elevation, data.shadow_color);
  const divider = box({ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, pointerEvents: "none", backgroundColor: cssColor(data.divider_color) ?? cssColor(OUTLINE_VARIANT.color) });
  // The Material fills the frame, also a forced height (it grows and shrinks with it); the Column
  // inside keeps its natural height, so the divider stays at the natural bottom.
  const column = box({ flex: "none", position: "relative", boxSizing: "border-box", display: "flex", flexDirection: "column" }, [
    bannerRow(data, single, actionCount),
    ...(!single && actionCount > 0 ? [actionBar(data, actionCount, true)] : []),
    ...(elevation === 0 ? [divider] : []),
  ]);
  return box(
    { flex: "1 1 auto", minHeight: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", ...paint, ...(shadow === undefined ? {} : { boxShadow: shadow }) },
    [column],
  );
}

/** The row inside `padding`: the `leading`, the content box taking the rest and, single-row, the action bar. */
function bannerRow(data: Data, single: boolean, actionCount: number): BoxPart {
  const padding = edgesOr(data.padding, single ? { top: 2, bottom: 0, start: 16, end: 0 } : { top: 24, bottom: 4, start: 16, end: 16 });
  const leadingPadding = edgesOr(data.leading_padding, { top: 0, bottom: 0, start: 0, end: 16 });
  return box({ boxSizing: "border-box", display: "flex", flexDirection: "row", alignItems: "center", ...paddingCss(padding) }, [
    ...(data.leading === undefined
      ? []
      : [box({ flex: "0 0 auto", boxSizing: "border-box", display: "flex", flexDirection: "column", ...paddingCss(leadingPadding) }, [slot("leading", { axis: "v", hugW: true, hugH: true })])]),
    box({ flex: "1 1 0px", minWidth: 0, display: "flex", flexDirection: "column" }, content(data)),
    ...(single && actionCount === 1 ? [actionBar(data, actionCount, false)] : []),
  ]);
}

/** The content (D4–D6): `content` > the runs; a partial `content_text_style` keeps bodyMedium for the missing fields. */
function content(data: Data): RenderPart[] {
  const own = obj(data.content_text_style) ?? {};
  const textStyle: Record<string, unknown> = { ...BANNER_TEXT, ...own };
  if (own.height === undefined && own.line_height !== undefined) Reflect.deleteProperty(textStyle, "height");
  if (data.content !== undefined) return [slot("content", { axis: "v", tightW: true, hugH: true, slotDefaults: { text: textStyle } })];
  const runs = [
    { text: typeof data.regular_text === "string" ? data.regular_text : "" },
    { text: typeof data.emphasized_text === "string" ? data.emphasized_text : "", style: { fontWeight: 600 } },
  ].filter((run) => run.text !== "");
  if (runs.length === 0) return [];
  const background = textRunCss(textStyle);
  const paragraph: TextPart = {
    kind: "text",
    style: { ...textStyleCss(textStyle, { fontSize: 14 }), textAlign: "start", overflowWrap: "break-word", maxWidth: "100%" },
    runs: runs.map((run) => ({ ...run, ...(background === undefined && run.style === undefined ? {} : { style: { ...background, ...run.style } }) })),
  };
  return [paragraph];
}

/**
 * The action bar; in the single-row layout its width is unbounded, so it never wraps. Below the
 * content (OverflowBar): one row when the actions' total width (spacing 8) fits the bar's inner width
 * (`100cqw`), else every action on its own line.
 */
function actionBar(data: Data, actionCount: number, below: boolean): BoxPart {
  const justify = BANNER_JUSTIFY[str(data.overflow_alignment) ?? "end"] ?? "flex-end";
  return box(
    {
      boxSizing: "border-box",
      ...(below ? {} : { flex: "0 0 auto" }),
      minHeight: atLeastZero(data.min_action_bar_height) ?? 52,
      paddingInlineStart: 8,
      paddingInlineEnd: 8,
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      // Align(centerEnd); below, a stacked (overflowing) overflow bar starts at the start instead.
      justifyContent: below ? "safe flex-end" : "flex-end",
      // Below the content: the width reference (`100cqw`) of the stacking test and the actions' cap;
      // the stacked overflow bar's empty overhang past the inner width is clipped.
      ...(below ? { containerType: "inline-size", overflowX: "clip" } : {}),
    },
    [
      box(
        {
          display: "flex",
          flexDirection: "row",
          flexWrap: below ? "wrap" : "nowrap",
          columnGap: 8,
          rowGap: 0,
          alignItems: "center",
          justifyContent: "flex-end",
          // Below: never shrunk to the bar, so a row wider than the bar stays measurable.
          ...(below ? { flex: "none", width: "max-content" } : {}),
        },
        // Loose and unbounded in the single-row bar.
        Array.from({ length: actionCount }, (_, index) => (below ? stackable(index, justify) : slot("actions", { axis: "h", hugW: true, hugH: true }, index))),
      ),
    ],
  );
}

/**
 * One action of the bar below the content. The overflow bar is the row's width (max-content,
 * uncapped), so `100% - 100cqw` is how far the row overflows the bar: each item's basis is 0 when it
 * fits (the item keeps its max-content) and huge otherwise, clamped to the row width, one item per
 * line. A stacked action sits in the first `100cqw` of its line, placed by `overflow_alignment`
 * (`min(100cqw, 100%)` is the item's own width in the row).
 */
function stackable(index: number, justify: string): BoxPart {
  return box({ flexGrow: 0, flexShrink: 0, flexBasis: "calc((100% - 100cqw) * 100000)", minWidth: "max-content", maxWidth: "100%", display: "flex" }, [
    box({ flex: "none", width: "min(100cqw, 100%)", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: justify }, [
      // Loose: at most the bar's inner width (`100cqw`: a percentage cap would drop out of the overflow bar's max-content width).
      slot("actions", { axis: "h", hugW: true, hugH: true, capW: "100cqw" }, index),
    ]),
  ]);
}

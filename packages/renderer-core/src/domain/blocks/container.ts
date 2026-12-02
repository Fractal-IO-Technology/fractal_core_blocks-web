import type { Data } from "../block-data.ts";
import type { BlockLayout, BlockRenderer, Layout } from "../block-renderer.ts";
import { cornerRadiiCss } from "../layout/corners.ts";
import { CLIPS } from "../layout/elevation.ts";
import { FULL_FILL, containerBounds } from "../layout/fill.ts";
import type { AxisBounds } from "../layout/fill.ts";
import { nonNegative } from "../layout/metrics.ts";
import { discLayer, transformCss } from "../layout/paint.ts";
import { withinParent } from "../layout/parent.ts";
import { box, slot } from "../layout/parts.ts";
import { childHasNoBaseline, childHoldsPinInput, childScrollsAlong, tightened } from "../layout/placement.ts";
import { sizing, within } from "../layout/sizing.ts";
import type { Axis, Fill, RenderContext, Style } from "../render-tree.ts";
import { alignmentOf, borderCss, boxPaintCss, cssBlendMode, flexAlign, isAlignment, joinShadows, paddingCss, resolveEdges, shadowCss } from "../style.ts";
import { num, obj, str } from "../values.ts";

/**
 * Contract 2.0 `container` (Flutter `Container`): a tight axis never fills.
 * Otherwise a container without a child, or with `alignment_geometry`, fills
 * the axis (Flutter `BoxConstraints.expand()` / `Align`); one that only wraps
 * its child is as greedy as the child.
 */
function containerFill(data: Data, layout: Layout): Fill {
  const { w, h } = containerBounds(data);
  const greedy = data.child === undefined || isAlignment(data.alignment_geometry) ? FULL_FILL : layout.fillOf(data.child, "v");
  return { w: w.exact === undefined && greedy.w, h: h.exact === undefined && greedy.h };
}

/**
 * The main-axis length of a `container` in a row / column laid out on `axis`: its exact bound there
 * (`size` or equal constraints), when it has no margin; `undefined` otherwise.
 */
function containerFixedMain(data: Data, axis: Axis): number | undefined {
  const margin = nonNegative(resolveEdges(data.margin));
  if (margin.top + margin.bottom + margin.start + margin.end > 0) return undefined;
  return containerBounds(data)[axis === "v" ? "h" : "w"].exact;
}

/**
 * What a `container` answers its parent: its fill (`containerFill`) and fixed length; its child's
 * baseline (none without one); its child's scroll and pin row on an axis without an exact bound.
 * It sizes itself from its child.
 */
const containerLayout: BlockLayout = {
  fill: (data, _axis, _flexChild, layout) => containerFill(data, layout),
  fixedMain: containerFixedMain,
  hasNoBaseline: childHasNoBaseline,
  scrollsAlong: (data, dim, layout) => containerBounds(data)[dim].exact === undefined && childScrollsAlong(data, dim, layout),
  holdsPinInput: (data, layout) => containerBounds(data).w.exact === undefined && childHoldsPinInput(data, layout),
  hugsChild: true,
};

/**
 * Contract 2.0 `container`, following Flutter `Container.build`: the decoration box is sized by
 * `size` / `constraints` (padding included, see `containerFill` for what fills), insets the child by
 * `padding` plus the border width, and paints, bottom to top: shadow, fill, image, overlays, border,
 * the child, the foreground decoration. Only `clip_behavior` other than `none` clips, and only the
 * child. A margin wraps the decoration in a margin box (the block's frame includes the margin, as a
 * Flutter `Container`'s size does); `transform` applies to that outermost box and never changes
 * layout. `fixed_size` is deprecated and ignored; `foreground_color` is inert.
 */
export const containerRenderer: BlockRenderer = {
  type: "container",
  layout: containerLayout,
  render(data, context, fill) {
    const { w, h } = containerBounds(data);
    const margin = nonNegative(resolveEdges(data.margin));
    const hasMargin = margin.top + margin.bottom + margin.start + margin.end > 0;
    const padding = nonNegative(resolveEdges(data.padding));
    const border = borderCss(data.border);
    const borderWidth = border === undefined ? 0 : (num(obj(data.border)?.width) ?? 1);
    const shape = str(data.shape);
    const circle = shape === "circle";
    const clip = typeof data.clip_behavior === "string" && CLIPS.includes(data.clip_behavior);
    const radii = cornerRadiiCss(data, shape);
    // Flutter `BoxShadow` defaults: opaque black, offset 0, blur 0.
    const shadow = shadowCss(data.shadow, false, "rgb(0, 0, 0)");
    const paint = boxPaintCss({ color: data.background_color, gradient: data.gradient, image: data.background_image, overlays: data.background_overlays });
    const foreground = obj(data.foreground_decoration);
    // A second `BoxDecoration`: its gradient replaces its color, then its image.
    const foregroundPaint = foreground === undefined ? {} : boxPaintCss({ color: foreground.color, gradient: foreground.gradient, image: foreground.image });
    const blend = cssBlendMode(data.background_blend_mode);
    const aligned = isAlignment(data.alignment_geometry);
    const alignment = alignmentOf(data.alignment_geometry);

    // A circle paints a disc layer; its shadow stays on the box when the box clips, or the clip would cut it.
    const discShadow = circle && !clip ? shadow : undefined;
    const back =
      circle && (Object.keys(paint).length > 0 || border !== undefined || discShadow !== undefined)
        ? discLayer({ ...paint, ...joinShadows(discShadow, border) }, true)
        : undefined;
    const front =
      Object.keys(foregroundPaint).length === 0
        ? undefined
        : circle
          ? discLayer(foregroundPaint, false)
          : box({ position: "absolute", inset: 0, pointerEvents: "none", ...radii, ...foregroundPaint });

    // A margin box deflates the constraints the decoration receives to a plain vertical slot.
    const decorationContext = hasMargin ? within(context, "v") : context;
    const sized = decorationSize(decorationContext, fill, w, h);
    const placed = withinParent(sized, decorationContext);
    // iOS proposes a bounded height to the child through a box with none of its own: the box is at
    // most that height, and its child shrinks to it.
    const capped: Style =
      h.exact === undefined && !Number.isFinite(h.max) && context.hugH !== true && placed.height === undefined && placed.maxHeight === undefined
        ? { ...placed, maxHeight: "100%" }
        : placed;
    // Tight constraints the container receives reach the decoration through the margin (Flutter
    // `Padding` deflates them); without a margin `renderBlock` tightens the whole part.
    const inherited = hasMargin && (context.tightW === true || context.tightH === true);
    const decorationStyle = inherited ? tightened(box(capped), { axis: "v", tightW: context.tightW, tightH: context.tightH }).style : capped;

    // A tight axis: the box's own exact size or a tight constraint it receives (Flutter passes it on).
    const tightW = w.exact !== undefined || context.tightW === true;
    const tightH = h.exact !== undefined || context.tightH === true;
    // The child keeps an unbounded axis only where the box itself has no definite length.
    const definiteW = tightW || (fill.w && Number.isFinite(w.max));
    const definiteH = tightH || (fill.h && Number.isFinite(h.max));
    // Without an alignment the child receives the box's constraints (Flutter): a tight axis forces it to fill.
    const childContext: RenderContext = {
      axis: "v",
      ...(context.hugW === true && !definiteW ? { hugW: true } : {}),
      ...(context.hugH === true && !definiteH ? { hugH: true } : {}),
      ...(!aligned && tightW ? { tightW: true } : {}),
      ...(!aligned && tightH ? { tightH: true } : {}),
      // A maximum height alone does not make the box's height definite, so its child gets it as a cap
      // (iOS proposes `min(max_height, proposal)` to the child).
      ...(!tightH && Number.isFinite(h.max) ? { capH: Math.max(0, h.max - padding.top - padding.bottom - 2 * borderWidth) } : {}),
    };

    const decoration = box(
      {
        ...decorationStyle,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: aligned ? flexAlign(alignment.v) : "flex-start",
        alignItems: aligned ? flexAlign(alignment.h) : "flex-start",
        ...paddingCss({
          top: padding.top + borderWidth,
          bottom: padding.bottom + borderWidth,
          start: padding.start + borderWidth,
          end: padding.end + borderWidth,
        }),
        ...radii,
        ...(circle ? joinShadows(clip ? shadow : undefined) : { ...paint, ...joinShadows(shadow, border) }),
        ...(clip ? { overflow: "hidden" } : {}),
        ...(blend === undefined ? {} : { mixBlendMode: blend as Style["mixBlendMode"] }),
        ...(back !== undefined || front !== undefined ? { position: "relative" } : {}),
        // A stacking context: the disc layer paints under the child (z-index -1) but above whatever is behind the box.
        ...(back === undefined ? {} : { zIndex: 0 }),
        ...(hasMargin ? {} : transformCss(data)),
      },
      [...(back === undefined ? [] : [back]), ...(data.child === undefined ? [] : [slot("child", childContext)]), ...(front === undefined ? [] : [front])],
    );
    if (!hasMargin) return decoration;
    return box(
      {
        ...withinParent(sizing(fill, context), context),
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        ...paddingCss(margin),
        ...transformCss(data),
      },
      [decoration],
    );
  },
};

/** The decoration's own size in `context`: exact on a tight axis, else bounded by the constraints. */
function decorationSize(context: RenderContext, fill: Fill, w: AxisBounds, h: AxisBounds): Style {
  const placed = sizing(fill, context, {
    width: w.exact,
    height: h.exact,
    maxWidth: w.exact === undefined && Number.isFinite(w.max) ? w.max : undefined,
    maxHeight: h.exact === undefined && Number.isFinite(h.max) ? h.max : undefined,
  });
  return {
    ...placed,
    ...(w.exact === undefined && w.min > 0 ? { minWidth: w.min } : {}),
    ...(h.exact === undefined && h.min > 0 ? { minHeight: h.min } : {}),
  };
}

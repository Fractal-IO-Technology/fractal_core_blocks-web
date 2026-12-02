import type { Data } from "../block-data.ts";
import type { BlockLayout, BlockRenderer, Layout } from "../block-renderer.ts";
import { cornerRadiiCss } from "../layout/corners.ts";
import { CLIPS, elevationShadowCss, tintOpacity } from "../layout/elevation.ts";
import { FULL_FILL, NO_FILL, sizeOf } from "../layout/fill.ts";
import { OUTLINE_VARIANT, cardMargin } from "../layout/metrics.ts";
import { discLayer } from "../layout/paint.ts";
import { keepExact, withinParent } from "../layout/parent.ts";
import { box, slot } from "../layout/parts.ts";
import { childHasNoBaseline, childHoldsPinInput, childScrollsAlong, tightened } from "../layout/placement.ts";
import { sizing, within } from "../layout/sizing.ts";
import type { Axis, Fill, RenderContext, Style } from "../render-tree.ts";
import { alignmentOf, borderCss, boxPaintCss, flexAlign, isAlignment, joinShadows, paddingCss, shadowCss } from "../style.ts";
import { num, str } from "../values.ts";

/**
 * Contract 2.0 `card` (Flutter `Card`): the constraints pass through to the child, so the card is as
 * greedy as its child; without a child it is the smallest size (its margin). `alignment_geometry`
 * fills each bounded axis, as a `container` with an alignment (Flutter `Align`). A `size` axis is
 * tight and never fills. The card is not a flex child.
 */
function cardFill(data: Data, layout: Layout): Fill {
  if (data.child === undefined) return NO_FILL;
  const size = sizeOf(data);
  const greedy = isAlignment(data.alignment_geometry) ? FULL_FILL : layout.fillOf(data.child, "v");
  return { w: size.width === undefined && greedy.w, h: size.height === undefined && greedy.h };
}

/** A card's main-axis length in a row / column laid out on `axis`: its `size` there plus the margin (Flutter `Card` wraps its `Material` in a `Padding`). */
function cardFixedMain(data: Data, axis: Axis): number | undefined {
  const length = axis === "v" ? sizeOf(data).height : sizeOf(data).width;
  if (length === undefined) return undefined;
  const margin = cardMargin(data);
  return length + (axis === "v" ? margin.top + margin.bottom : margin.start + margin.end);
}

/**
 * What a `card` answers its parent: its fill (`cardFill`) and fixed length; its child's baseline
 * (none without one); its child's scroll and pin row on an axis without a `size`. It sizes itself
 * from its child.
 */
const cardLayout: BlockLayout = {
  fill: (data, _axis, _flexChild, layout) => cardFill(data, layout),
  fixedMain: cardFixedMain,
  hasNoBaseline: childHasNoBaseline,
  scrollsAlong: (data, dim, layout) => (dim === "w" ? sizeOf(data).width : sizeOf(data).height) === undefined && childScrollsAlong(data, dim, layout),
  holdsPinInput: (data, layout) => sizeOf(data).width === undefined && childHoldsPinInput(data, layout),
  hugsChild: true,
};

/**
 * Contract 2.0 `card`, following Flutter `Card` / `Card.filled` / `Card.outlined` with the Material
 * 3 defaults (`_CardDefaultsM3`). Two boxes: the outer one is the block's frame and carries the
 * `margin` (default all 4) as padding; the inner one is the card (its `size`, margin excluded),
 * with no padding (the border does not inset the child). The constraints pass through: the card
 * hugs a child within loose constraints, and a `size` or tight constraints from the parent force
 * the child (`tightW` / `tightH`); the child sits at the top start (logical, mirrored in RTL) unless
 * `alignment_geometry` places it as in a `container`. Without a child the card is its margin.
 *
 * Paint, bottom to top: the elevation shadow (CSS Material 3 level, `shadow_color`; `shadow`
 * replaces it) outside the shape and never clipped, the fill (`gradient`, else `background_color`,
 * else the `variant` token), the `surface_tint_color` overlay at the elevation's opacity, the child,
 * the border inside the edge (`outlined` defaults to `#CAC4D0`, 1). With `border_on_foreground`
 * false the border is an inset shadow on the card box, under the child. `clip_behavior` `none`
 * (default) lets the child overflow; any other value clips it to the shape (`circle`: an ellipse on
 * a non-square box, as `container`). `circle` paints a disc with the shorter side as diameter,
 * `capsule` rounds by half the shorter side, `rect` by `corner_radius` (default 12) and `corner_radii`.
 * `semantic_container` has no effect on web (no semantics tree); `padding`, `foreground_color`,
 * `fixed_size`, `background_image` and `background_overlays` are deprecated and ignored.
 */
export const cardRenderer: BlockRenderer = {
  type: "card",
  layout: cardLayout,
  render(data, context, fill) {
    const size = sizeOf(data);
    const margin = cardMargin(data);
    const variant = str(data.variant) ?? "elevated";
    const elevation = Math.max(0, num(data.elevation) ?? (variant === "elevated" ? 1 : 0));
    const shape = str(data.shape);
    const circle = shape === "circle";
    const clip = typeof data.clip_behavior === "string" && CLIPS.includes(data.clip_behavior);
    const radii = cornerRadiiCss(data, shape, 12);
    const shadow = data.shadow !== undefined ? shadowCss(data.shadow) : elevationShadowCss(elevation, data.shadow_color);
    const tint = data.surface_tint_color === undefined ? 0 : tintOpacity(elevation);
    const paint = boxPaintCss({
      color: data.background_color ?? { color: CARD_FILLS[variant] ?? ELEVATED_FILL },
      gradient: data.gradient,
      overlays: tint > 0 ? [{ color: data.surface_tint_color, opacity: tint }] : [],
    });
    const border = borderCss(data.border ?? (variant === "outlined" ? OUTLINE_VARIANT : undefined));
    const foreground = border !== undefined && data.border_on_foreground !== false;
    const aligned = isAlignment(data.alignment_geometry);
    const alignment = alignmentOf(data.alignment_geometry);

    // A circle paints a disc layer; its shadow stays on the box when the box clips, or the clip would cut it.
    const discShadow = circle && !clip ? shadow : undefined;
    const back = circle ? discLayer({ ...paint, ...joinShadows(discShadow, foreground ? undefined : border) }, true) : undefined;
    const front = !foreground
      ? undefined
      : circle
        ? discLayer({ boxShadow: border }, false)
        : box({ position: "absolute", inset: 0, pointerEvents: "none", ...radii, boxShadow: border });

    const inner = within(context, "v");
    // iOS limits only the card's frame (below) to the parent; the card box keeps its exact `size` and
    // gives it to the child, overflowing a smaller frame.
    const placed = keepExact(withinParent(sizing(fill, inner, { width: size.width, height: size.height }), inner), size);
    const clampH = size.height !== undefined && context.hugH !== true;
    // Without an exact height on a bounded one, iOS proposes what the frame leaves inside the margin: the
    // card box and its child shrink to it.
    const shrinkH = size.height === undefined && context.hugH !== true;
    const shrunk: Style = shrinkH ? { ...placed, minHeight: 0 } : placed;
    // Tight constraints reach the card box through the margin (Flutter `Padding` deflates them).
    const card =
      context.tightW === true || context.tightH === true ? tightened(box(shrunk), { axis: "v", tightW: context.tightW, tightH: context.tightH }).style : shrunk;
    const tightW = !aligned && (size.width !== undefined || context.tightW === true);
    const tightH = !aligned && (size.height !== undefined || context.tightH === true);
    const childContext: RenderContext = {
      ...boundedBy(context, "v", size),
      ...(tightW ? { tightW: true } : {}),
      ...(tightH ? { tightH: true } : {}),
      ...(shrinkH && !tightH ? { capH: "100%" } : {}),
    };

    const decoration = box(
      {
        ...card,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: aligned ? flexAlign(alignment.v) : "flex-start",
        alignItems: aligned ? flexAlign(alignment.h) : "flex-start",
        ...radii,
        ...(circle ? joinShadows(clip ? shadow : undefined) : { ...paint, ...joinShadows(shadow, foreground ? undefined : border) }),
        ...(clip ? { overflow: "hidden" } : {}),
        ...(back !== undefined || front !== undefined ? { position: "relative" } : {}),
        // A stacking context: the disc layer paints under the child (z-index -1) but above whatever is behind the box.
        ...(back === undefined ? {} : { zIndex: 0 }),
      },
      [...(back === undefined ? [] : [back]), ...(data.child === undefined ? [] : [slot("child", childContext)]), ...(front === undefined ? [] : [front])],
    );
    return box(
      {
        ...withinParent(sizing(fill, context), context),
        ...(clampH ? { maxHeight: "100%", minHeight: 0 } : {}),
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        ...paddingCss(margin),
      },
      [decoration],
    );
  },
};

/** The fill of an `elevated` card, and of an unknown `variant`. */
const ELEVATED_FILL = "#F7F2FA";

/** Material 3 baseline light color tokens of a card's `variant` (Flutter `_CardDefaultsM3`). */
const CARD_FILLS: Partial<Record<string, string>> = { elevated: ELEVATED_FILL, filled: "#E6E0E9", outlined: "#FEF7FF" };

/** The unbounded axes of `context` a child on `axis` keeps where `size` gives the box no exact length. */
function boundedBy(context: RenderContext, axis: Axis, size: { readonly width?: number; readonly height?: number }): RenderContext {
  return {
    axis,
    ...(context.hugW === true && size.width === undefined ? { hugW: true } : {}),
    ...(context.hugH === true && size.height === undefined ? { hugH: true } : {}),
  };
}

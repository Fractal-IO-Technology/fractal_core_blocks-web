import type { Data } from "../block-data.ts";
import { cssColor, resolveEdges } from "../style.ts";
import type { Edges } from "../style.ts";
import { num, obj, str } from "../values.ts";
import { sizeOf } from "./fill.ts";
import { ICON_SIZE } from "./parts.ts";

/**
 * The sizes of a block known from its data alone, ported from the Fractal composer's render model
 * (`layout.ts`). Each block strategy reads its own, to draw the block and to answer its
 * `BlockLayout.fixedMain` when a row / column plans its main axis.
 */

export function nonNegative(edges: Edges | undefined): Edges {
  return {
    top: Math.max(0, edges?.top ?? 0),
    bottom: Math.max(0, edges?.bottom ?? 0),
    start: Math.max(0, edges?.start ?? 0),
    end: Math.max(0, edges?.end ?? 0),
  };
}

/** A card's margin: absent, Flutter's default `EdgeInsets.all(4.0)`; negative constants count as 0. */
export function cardMargin(data: Data): Edges {
  return data.margin === undefined ? { top: 4, bottom: 4, start: 4, end: 4 } : nonNegative(resolveEdges(data.margin));
}

/**
 * The side of an `icon` block's square (Flutter `Icon.size`, default 24; negative counts as 0).
 * `apply_text_scaling` scales it by the ambient text scale factor, which is 1 on web.
 */
export function iconBlockSize(data: Data): number {
  return Math.max(0, num(data.icon_size) ?? ICON_SIZE);
}

/** Flutter `VisualDensity.baseSizeAdjustment` per axis: 4 points per step. */
export const VISUAL_DENSITY: Readonly<Record<string, number>> = { standard: 0, comfortable: -4, compact: -8 };

/** Flutter `kMinInteractiveDimension`, the padded tap target. */
export const TAP_TARGET = 48;

/**
 * The sizes of an `icon_button`, from its data alone (Flutter `ButtonStyleButton`): `padding`
 * (default all 8) plus the density on the top and bottom only (the horizontal padding never
 * shrinks, `dx = max(0, …)`), clamped at 0; the constraints (each bound absent: min 40, max
 * unbounded) with the density added to the minimums; `size` (fixedSize) clamped into them; the
 * visual = `size`, else icon + padding clamped into the constraints; the frame = the visual, at
 * least 48 + density per axis when `tap_target_size` is `padded` (the default).
 */
export function iconButtonMetrics(data: Data): { visual: { width: number; height: number }; frame: { width: number; height: number }; padding: Edges } {
  const density = VISUAL_DENSITY[str(data.visual_density) ?? "standard"] ?? 0;
  const edges = resolveEdges(data.padding);
  const base = edges === undefined ? { top: 8, bottom: 8, start: 8, end: 8 } : nonNegative(edges);
  const padding: Edges = { ...base, top: Math.max(0, base.top + density), bottom: Math.max(0, base.bottom + density) };
  const iconSize = iconBlockSize(data);
  const constraints = obj(data.constraints);
  const size = sizeOf(data);
  const axis = (content: number, exact: number | undefined, min: unknown, max: unknown): number => {
    const hi = Math.max(0, num(max) ?? Infinity);
    // Flutter maps `constraints` straight to minimumSize: a min left out of it is 0; 40 only without constraints.
    const lo = Math.min(hi, Math.max(0, Math.max(0, num(min) ?? (constraints === undefined ? 40 : 0)) + density));
    return Math.min(hi, Math.max(lo, exact ?? content));
  };
  const visual = {
    width: axis(iconSize + padding.start + padding.end, size.width, constraints?.min_width, constraints?.max_width),
    height: axis(iconSize + padding.top + padding.bottom, size.height, constraints?.min_height, constraints?.max_height),
  };
  const target = data.tap_target_size === "shrink_wrap" ? 0 : Math.max(0, TAP_TARGET + density);
  return { visual, frame: { width: Math.max(visual.width, target), height: Math.max(visual.height, target) }, padding };
}

export const TEXT_BUTTON_VARIANTS = ["text", "filled", "filled_tonal", "elevated", "outlined"] as const;
export type TextButtonVariant = (typeof TEXT_BUTTON_VARIANTS)[number];

/** One axis of a button's constraints: the minimum, the maximum and the clamped fixedSize. */
export interface ButtonAxis {
  readonly lo: number;
  readonly hi: number;
  readonly exact?: number;
}

/**
 * The sizes of a `text_button`, from its data alone (Flutter `ButtonStyleButton`): `padding` (absent:
 * text 12 / 8, with an `icon` end 16; the other variants 24 / 0, with an `icon` start 16) plus the
 * density on the top and bottom only, clamped at 0; per axis the minimum (`minimum_size`, an axis
 * left out = 64 / 40, D4) plus the density, at most the maximum (`maximum_size`, an axis left out =
 * unbounded); `size` (fixedSize) clamped into them; the frame's minimum = the visual's minimum (or
 * its exact size), at least 48 + density per axis when `tap_target_size` is `padded` (the default).
 */
export function textButtonMetrics(data: Data): {
  variant: TextButtonVariant;
  padding: Edges;
  w: ButtonAxis;
  h: ButtonAxis;
  visual: { width?: number; height?: number };
  frame: { minWidth: number; minHeight: number };
} {
  const variant = TEXT_BUTTON_VARIANTS.find((name) => name === data.variant) ?? "text";
  const density = VISUAL_DENSITY[str(data.visual_density) ?? "standard"] ?? 0;
  const hasIcon = obj(data.icon) !== undefined;
  const edges = resolveEdges(data.padding);
  const base: Edges =
    edges !== undefined
      ? nonNegative(edges)
      : variant === "text"
        ? { top: 8, bottom: 8, start: 12, end: hasIcon ? 16 : 12 }
        : { top: 0, bottom: 0, start: hasIcon ? 16 : 24, end: 24 };
  const padding: Edges = { ...base, top: Math.max(0, base.top + density), bottom: Math.max(0, base.bottom + density) };
  const minimum = obj(data.minimum_size);
  const maximum = obj(data.maximum_size);
  const size = sizeOf(data);
  const axis = (fallback: number, min: unknown, max: unknown, exact: number | undefined): ButtonAxis => {
    const hi = Math.max(0, num(max) ?? Infinity);
    const lo = Math.min(hi, Math.max(0, Math.max(0, num(min) ?? fallback) + density));
    return exact === undefined ? { lo, hi } : { lo, hi, exact: Math.min(hi, Math.max(lo, Math.max(0, exact))) };
  };
  const w = axis(64, minimum?.width, maximum?.width, size.width);
  const h = axis(40, minimum?.height, maximum?.height, size.height);
  const target = data.tap_target_size === "shrink_wrap" ? 0 : Math.max(0, TAP_TARGET + density);
  return {
    variant,
    padding,
    w,
    h,
    visual: { width: w.exact, height: h.exact },
    frame: { minWidth: Math.max(w.exact ?? w.lo, target), minHeight: Math.max(h.exact ?? h.lo, target) },
  };
}

/** A number of at least 0, else `undefined` (contract 2.0 numbers are >= 0; a negative one counts as absent). */
export function atLeastZero(value: unknown): number | undefined {
  const number = num(value);
  return number !== undefined && number >= 0 ? number : undefined;
}

/** `outlineVariant`: the side of an `outlined` card without a `border`. */
export const OUTLINE_VARIANT = { color: { color: "#CAC4D0" }, width: 1 };

/**
 * The web hairline for a `divider` with `thickness` 0 (Flutter: exactly one device pixel). The render
 * model is static CSS, so it is 0.5 px: one device pixel at 2x, a light 1 px line at 1x.
 */
export const HAIRLINE = 0.5;

/** A `divider`'s resolved keys: the box across the line (`extent`), the line, its indents, radius and color. */
export function divider(data: Data) {
  const extent = atLeastZero(data.height) ?? 16;
  const thickness = atLeastZero(data.thickness) ?? 1;
  return {
    vertical: data.is_vertical === true,
    extent,
    line: thickness === 0 ? HAIRLINE : Math.min(thickness, extent),
    indent: atLeastZero(data.indent) ?? 0,
    endIndent: atLeastZero(data.end_indent) ?? 0,
    radius: atLeastZero(data.corner_radius),
    color: cssColor(data.color) ?? cssColor(OUTLINE_VARIANT.color),
  };
}

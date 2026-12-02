import type { RenderContext, Style } from "../render-tree.ts";

/**
 * How a leaf block keeps to the room its parent offers, ported from the Fractal composer's render
 * model (`layout.ts`).
 */

/**
 * `css` clamped to the parent on each bounded axis (no `hugW` / `hugH`; a row / column's main axis is
 * unbounded for its non-flex children), so the block never exceeds what its parent offers: the width
 * always, the height when it is exact (a CSS percentage height only resolves against a definite
 * parent, so an unbounded parent leaves it alone either way).
 */
export function withinParent(css: Style, context: RenderContext): Style {
  const width: Style =
    context.hugW !== true && css.width !== "100%" ? { maxWidth: typeof css.maxWidth === "number" ? `min(${css.maxWidth}px, 100%)` : "100%" } : {};
  const height: Style =
    context.hugH !== true && typeof css.height === "number" ? { maxHeight: typeof css.maxHeight === "number" ? `min(${css.maxHeight}px, 100%)` : "100%" } : {};
  return { ...css, ...width, ...height };
}

/** `css` without the parent clamp on the axes `size` fixes (iOS keeps an exact size past the proposal). */
export function keepExact(css: Style, size: { readonly width?: number; readonly height?: number }): Style {
  const kept = { ...css };
  if (size.width !== undefined && kept.width === size.width) Reflect.deleteProperty(kept, "maxWidth");
  if (size.height !== undefined && kept.height === size.height) Reflect.deleteProperty(kept, "maxHeight");
  return kept;
}

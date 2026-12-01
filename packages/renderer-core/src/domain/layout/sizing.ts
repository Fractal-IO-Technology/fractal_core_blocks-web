import type { Axis, Fill, RenderContext, Style } from "../render-tree.ts";

/**
 * How a parent's context becomes a block's CSS placement, ported from the Fractal composer's
 * render model (`layout.ts`).
 */

/** A wrapper keeps its parent's stack axis, the way SwiftUI modifiers do. */
export const direction = (axis: Axis) => (axis === "v" ? "column" : "row");

/** The unbounded axes of `context`, passed on to a child laid out on `axis`. */
export function within(context: RenderContext, axis: Axis, extra: Omit<RenderContext, "axis"> = {}): RenderContext {
  return {
    axis,
    ...(context.hugW === true ? { hugW: true } : {}),
    ...(context.hugH === true ? { hugH: true } : {}),
    ...extra,
  };
}

export const FIXED: RenderContext = { axis: "v", hugW: true, hugH: true };

export interface Frame {
  width?: number;
  height?: number;
  maxWidth?: number;
  maxHeight?: number;
}

/** CSS that places a block with `fill` and `frame` inside a parent offering `context`. */
export function sizing(fill: Fill, context: RenderContext, frame: Frame = {}): Style {
  const vertical = context.axis === "v";
  const fillW = fill.w && context.hugW !== true;
  const fillH = fill.h && context.hugH !== true;
  const growMain = vertical ? fillH : fillW;
  const crossFill = vertical ? fillW : fillH;
  const css: Style = {};

  // One `flex` shorthand, never a separate `flexShrink`: React warns when a rerender drops one of a
  // shorthand's longhands while the shorthand stays (an edited size, an undo). A fixed side stops shrinking.
  let grow = growMain ? 1 : 0;
  let basis = growMain ? "0px" : "auto";
  const fixedSide = frame.width !== undefined || frame.height !== undefined;
  if (growMain && !vertical) css.minWidth = 0;
  // A fixed width on a row's main axis neither grows nor shrinks.
  if (frame.width !== undefined && !vertical) {
    grow = 0;
    basis = "auto";
  }
  css.flex = `${grow} ${fixedSide ? 0 : 1} ${basis}`;
  if (crossFill) {
    if (vertical) css.width = "100%";
    else css.alignSelf = "stretch";
  }

  if (frame.maxWidth !== undefined) css.maxWidth = frame.maxWidth;
  if (frame.maxHeight !== undefined) css.maxHeight = frame.maxHeight;
  // A greedy axis the parent does not offer still reaches its maximum.
  if (fill.w && !fillW && frame.maxWidth !== undefined) css.width = frame.maxWidth;
  if (fill.h && !fillH && frame.maxHeight !== undefined) css.height = frame.maxHeight;

  if (frame.width !== undefined) css.width = frame.width;
  if (frame.height !== undefined) css.height = frame.height;
  return css;
}

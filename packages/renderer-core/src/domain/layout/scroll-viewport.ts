import type { Data } from "../block-data.ts";
import type { BoxPart, Fill, RenderContext, Style } from "../render-tree.ts";
import { paddingCss, resolveEdges } from "../style.ts";
import { nonNegative } from "./metrics.ts";
import { sizing } from "./sizing.ts";

/**
 * The viewport of the scroll views (`single_child_scroll`, `grid`, `list`), ported from the Fractal
 * composer's render model (`layout.ts`): the block's frame, which carries `padding` and scrolls its
 * content along the main axis with the S13 scroll keys.
 */

/**
 * The overflow of a scroll view's viewport for the S13 scroll keys: `clip_behavior` `none` is
 * visible on both axes, any other value clips across and scrolls along the main axis, unless
 * `physics` is `never` or the view does not scroll (`scrolls` false: hidden); `physics` `bouncing` /
 * `clamping` set `overscroll-behavior` on the main axis. No scrollbar.
 */
export function scrollViewportCss(data: Data, vertical: boolean, scrolls = true): Style {
  const clips = data.clip_behavior !== "none";
  const main = !clips ? "visible" : !scrolls || data.physics === "never" ? "hidden" : "auto";
  const cross = clips ? "hidden" : "visible";
  const overscroll = data.physics === "bouncing" ? "auto" : data.physics === "clamping" ? "none" : undefined;
  return {
    overflowX: vertical ? cross : main,
    overflowY: vertical ? main : cross,
    ...(overscroll === undefined ? {} : vertical ? { overscrollBehaviorY: overscroll } : { overscrollBehaviorX: overscroll }),
    scrollbarWidth: "none",
  };
}

/**
 * The viewport's placement: `sizing` with `fill` in `context`, capped at the parent on each bounded
 * axis it has no length on (Flutter `constraints.constrain`), so a larger content scrolls.
 */
export function viewportPlacement(fill: Fill, context: RenderContext): Style {
  const placed = sizing(fill, context);
  return {
    ...placed,
    ...(context.hugW !== true && placed.width === undefined ? { maxWidth: "100%" } : {}),
    ...(context.hugH !== true && placed.height === undefined ? { maxHeight: "100%" } : {}),
  };
}

/** The viewport's flex direction along the main axis; `reverse` starts it at the end, where browsers also start the scroll position. */
export function scrollDirection(vertical: boolean, reverse: boolean): "column" | "column-reverse" | "row" | "row-reverse" {
  if (vertical) return reverse ? "column-reverse" : "column";
  return reverse ? "row-reverse" : "row";
}

/** The viewport's `padding`: a border-box inset, absent = 0, a negative constant counting as 0. */
export function viewportPaddingCss(data: Data): Style {
  return paddingCss(nonNegative(resolveEdges(data.padding)));
}

/** `part` with the `keyboardDismiss` marker when `keyboard_dismiss_behavior` is `on_drag` (see `BoxPart`). */
export function withKeyboardDismiss(data: Data, part: BoxPart): BoxPart {
  return data.keyboard_dismiss_behavior === "on_drag" ? { ...part, keyboardDismiss: "on_drag" } : part;
}

/**
 * Whether a scroll view scrolls along `dim` ("w": horizontal, "h": vertical): its own scroll axis
 * (`is_vertical`, default vertical), whose viewport a bounded ancestor bounds (`BlockLayout.scrollsAlong`).
 */
export function scrollsOwnAxis(data: Data, dim: "w" | "h"): boolean {
  return (data.is_vertical === false) === (dim === "w");
}

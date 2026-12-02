import type { Data } from "../block-data.ts";
import type { BlockRenderer, Layout } from "../block-renderer.ts";
import { NO_FILL } from "../layout/fill.ts";
import { box, slot } from "../layout/parts.ts";
import { childScrollsAlong } from "../layout/placement.ts";
import { scrollDirection, scrollViewportCss, scrollsOwnAxis, viewportPaddingCss, viewportPlacement, withKeyboardDismiss } from "../layout/scroll-viewport.ts";
import { within } from "../layout/sizing.ts";
import type { Axis, Fill, RenderContext } from "../render-tree.ts";

/**
 * Contract 2.0 `single_child_scroll` (Flutter `SingleChildScrollView`): the viewport hugs its child,
 * so it is never greedy on its scroll axis (the child gets it unbounded) and is as greedy as its
 * child on the cross axis. As a direct child of a row / column it is not a flex child: the stack lays
 * it out unbounded along the stack's main axis (Flutter `RenderFlex`), so it is not greedy there.
 */
function scrollFill(data: Data, axis: Axis, flexChild: boolean, layout: Layout): Fill {
  if (data.child === undefined) return NO_FILL;
  const vertical = data.is_vertical !== false;
  const child = layout.fillOf(data.child, vertical ? "v" : "h");
  const fill: Fill = vertical ? { w: child.w, h: false } : { w: false, h: child.h };
  if (!flexChild) return fill;
  return axis === "v" ? { w: fill.w, h: false } : { w: false, h: fill.h };
}

/**
 * Contract 2.0 `single_child_scroll`, following Flutter `SingleChildScrollView` /
 * `_RenderSingleChildViewport`, ported from the Fractal composer's render model (`renderScroll`):
 * the child gets the scroll's constraints with the main axis unbounded (`hugH` / `hugW`) and the
 * cross axis as received (a tight one is passed on as `tightW` / `tightH`), both deflated by
 * `padding`; the viewport hugs the child plus `padding` (a border box), capped at the parent on a
 * bounded axis (`constraints.constrain`), and a larger child scrolls. The child sits at the start
 * (`flex-start` follows the layout direction, so RTL is mirrored). As a direct child of a row /
 * column the scroll is laid out unbounded along the stack's main axis: it hugs, never shrinks and
 * does not scroll there; inside `expanded` / `flexible` it takes the share (tight constraints).
 *
 * - `reverse`: `column-reverse` / `row-reverse`, so a smaller child sits at the end and browsers
 *   start the scroll position at the end (Flutter offset 0 shows the end).
 * - `clip_behavior`: `hard_edge` (default) and the anti-alias variants clip to the viewport; `none`
 *   is visible overflow on both axes. Web deviation: CSS cannot scroll without clipping, so a `none`
 *   scroll paints its child outside the viewport at offset 0 and the user cannot scroll it.
 * - `physics`: `never` is `overflow: hidden` on the main axis (programmatic offset only); `bouncing`
 *   / `clamping` set `overscroll-behavior` `auto` / `none` on the main axis (the closest browser
 *   behavior: rubber-banding and scroll chaining where the browser has them, or none); absent leaves
 *   the browser default.
 * - `keyboard_dismiss_behavior: on_drag`: the `keyboardDismiss` marker on the part (see `BoxPart`).
 *
 * `show_scroll_indicator` (deprecated) and the other common keys are ignored; no scrollbar is shown.
 * A parent sees its fill (`scrollFill`) and that it scrolls along its own axis, or along the other
 * one when its child does.
 */
export const singleChildScrollRenderer: BlockRenderer = {
  type: "single_child_scroll",
  layout: {
    fill: scrollFill,
    scrollsAlong: (data, dim, layout) => scrollsOwnAxis(data, dim) || childScrollsAlong(data, dim, layout),
  },
  render(data, context, fill) {
    const vertical = data.is_vertical !== false;
    const flexChild = context.flexChild === true;
    // A row / column lays a non-flex child out unbounded along its main axis.
    const own: RenderContext = flexChild ? { ...context, ...(context.axis === "v" ? { hugH: true } : { hugW: true }) } : context;
    const viewport = viewportPlacement(fill, own);
    // A flex direct child never grows or shrinks; `flex` is already a key, so its place stays.
    const placed = flexChild ? { ...viewport, flex: "0 0 auto" } : viewport;

    const tightCross = vertical ? context.tightW === true : context.tightH === true;
    const childContext = within(own, vertical ? "v" : "h", {
      ...(vertical ? { hugH: true } : { hugW: true }),
      ...(tightCross ? (vertical ? { tightW: true } : { tightH: true }) : {}),
    });
    const part = box(
      {
        ...placed,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: scrollDirection(vertical, data.reverse === true),
        alignItems: "flex-start",
        justifyContent: "flex-start",
        ...scrollViewportCss(data, vertical),
        ...viewportPaddingCss(data),
      },
      data.child === undefined ? [] : [slot("child", childContext)],
    );
    return withKeyboardDismiss(data, part);
  },
};

import type { BlockRenderer } from "../block-renderer.ts";
import { box, slot } from "../layout/parts.ts";
import { scrollDirection, scrollViewportCss, viewportPaddingCss, viewportPlacement, withKeyboardDismiss } from "../layout/scroll-viewport.ts";
import { within } from "../layout/sizing.ts";
import type { RenderContext } from "../render-tree.ts";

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
 */
export const singleChildScrollRenderer: BlockRenderer = {
  type: "single_child_scroll",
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

import type { BlockRenderer } from "../block-renderer.ts";
import { nonNegative } from "../layout/metrics.ts";
import { box, slot } from "../layout/parts.ts";
import { direction, sizing, within } from "../layout/sizing.ts";
import type { Style } from "../render-tree.ts";
import { paddingCss, resolveEdges } from "../style.ts";

/**
 * Contract 2.0 `padding`, following Flutter `RenderPadding`, ported from the Fractal composer's
 * render model (`renderPadding`): the child gets the parent's constraints deflated by the insets
 * (tight stays tight, so `tightW` / `tightH` are passed on; an unbounded axis stays unbounded) and
 * sits at the top start; the block is the child's size plus the insets, constrained to the parent.
 * Without a child it is the insets' size. Negative constants count as 0. Only `child` and `padding`
 * apply; the other common keys are ignored.
 *
 * Two boxes: the outer one is the block's frame, at most the parent's size on a bounded axis; the
 * inner one carries the insets and fills it, so when the insets exceed the space the frame stays
 * clamped and the child gets no room (it may overflow) instead of the insets growing the frame.
 */
export const paddingRenderer: BlockRenderer = {
  type: "padding",
  render(data, context, fill) {
    const { axis } = context;
    const topStart: Style = { display: "flex", flexDirection: direction(axis), alignItems: "flex-start", justifyContent: "flex-start" };
    const childContext = within(context, axis, {
      ...(context.tightW === true ? { tightW: true } : {}),
      ...(context.tightH === true ? { tightH: true } : {}),
    });
    return box(
      {
        ...sizing(fill, context),
        boxSizing: "border-box",
        ...(context.hugW === true ? {} : { maxWidth: "100%" }),
        ...(context.hugH === true ? {} : { maxHeight: "100%" }),
        ...topStart,
      },
      [
        box(
          {
            boxSizing: "border-box",
            flex: "1 1 auto",
            alignSelf: "stretch",
            minWidth: 0,
            minHeight: 0,
            ...topStart,
            ...paddingCss(nonNegative(resolveEdges(data.padding))),
          },
          data.child === undefined ? [] : [slot("child", childContext)],
        ),
      ],
    );
  },
};

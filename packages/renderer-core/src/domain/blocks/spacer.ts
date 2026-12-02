import type { BlockRenderer } from "../block-renderer.ts";
import { flexFill } from "../layout/fill.ts";
import { flexChildBox } from "../layout/flex-child.ts";

/**
 * Contract 2.0 `spacer`, following Flutter `Spacer` = `Expanded(flex, child: SizedBox.shrink())`: its
 * flex share × 0 in a bounded row / column, 0 × 0 anywhere else, no minimum. Only `flex` is read;
 * `child` is never rendered. A flex child with the fill of an `expanded` with no child, and no baseline.
 */
export const spacerRenderer: BlockRenderer = {
  type: "spacer",
  layout: {
    fill: (_data, axis, flexChild, layout) => flexFill({}, axis, flexChild, layout),
    hasNoBaseline: () => true,
    flexChild: true,
  },
  render: (data, context, fill, layout) => flexChildBox({ flex: data.flex }, context, fill, true, layout),
};

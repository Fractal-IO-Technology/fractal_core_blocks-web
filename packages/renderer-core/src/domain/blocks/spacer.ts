import type { BlockRenderer } from "../block-renderer.ts";
import { flexChildBox } from "../layout/flex-child.ts";

/**
 * Contract 2.0 `spacer`, following Flutter `Spacer` = `Expanded(flex, child: SizedBox.shrink())`: its
 * flex share × 0 in a bounded row / column, 0 × 0 anywhere else, no minimum. Only `flex` is read;
 * `child` is never rendered.
 */
export const spacerRenderer: BlockRenderer = {
  type: "spacer",
  render: (data, context, fill) => flexChildBox({ flex: data.flex }, context, fill, true),
};

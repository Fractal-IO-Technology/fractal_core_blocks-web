import type { BlockRenderer } from "../block-renderer.ts";
import { flexChildBox } from "../layout/flex-child.ts";

/**
 * Contract 2.0 `expanded` and `flexible`, one path (`flexChildBox`), following Flutter `RenderFlex`:
 * in a bounded row / column they take their flex share of the main axis (`flex`, default 1);
 * outside one they are transparent. `expanded` always forces its child to the share (`tight`).
 */
export const expandedRenderer: BlockRenderer = {
  type: "expanded",
  render: (data, context, fill) => flexChildBox(data, context, fill, true),
};

/** `flexible` forces its child to the share only with `fit: tight`; `loose` (default) packs to the child within it. */
export const flexibleRenderer: BlockRenderer = {
  type: "flexible",
  render: (data, context, fill) => flexChildBox(data, context, fill, data.fit === "tight"),
};

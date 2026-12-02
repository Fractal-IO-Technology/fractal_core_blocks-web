import type { BlockLayout, BlockRenderer } from "../block-renderer.ts";
import { flexFill } from "../layout/fill.ts";
import { flexChildBox } from "../layout/flex-child.ts";
import { childHasNoBaseline, childHoldsPinInput, childScrollsAlong } from "../layout/placement.ts";

/**
 * What an `expanded` / `flexible` answers its parent: a flex child of a row / column (`flexFill`),
 * otherwise transparent, so its baseline, scroll and pin row are its child's, and it sizes itself
 * from its child.
 */
const flexChildLayout: BlockLayout = {
  fill: flexFill,
  hasNoBaseline: childHasNoBaseline,
  scrollsAlong: childScrollsAlong,
  holdsPinInput: childHoldsPinInput,
  flexChild: true,
  hugsChild: true,
};

/**
 * Contract 2.0 `expanded` and `flexible`, one path (`flexChildBox`), following Flutter `RenderFlex`:
 * in a bounded row / column they take their flex share of the main axis (`flex`, default 1);
 * outside one they are transparent. `expanded` always forces its child to the share (`tight`).
 */
export const expandedRenderer: BlockRenderer = {
  type: "expanded",
  layout: flexChildLayout,
  render: (data, context, fill, layout) => flexChildBox(data, context, fill, true, layout),
};

/** `flexible` forces its child to the share only with `fit: tight`; `loose` (default) packs to the child within it. */
export const flexibleRenderer: BlockRenderer = {
  type: "flexible",
  layout: {
    ...flexChildLayout,
    // Loose with no child, or a child not greedy on the main axis: Flutter packs it to its child.
    packs: (data, axis, layout) => data.fit !== "tight" && (data.child === undefined || !layout.mainFill(data.child, axis)),
  },
  render: (data, context, fill, layout) => flexChildBox(data, context, fill, data.fit === "tight", layout),
};

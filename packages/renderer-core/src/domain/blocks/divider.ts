import type { BlockRenderer } from "../block-renderer.ts";
import { divider } from "../layout/metrics.ts";
import { box } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { Style } from "../render-tree.ts";

/**
 * Contract 2.0 `divider`, following Flutter `Divider` / `VerticalDivider`: a box `height` across the
 * line (default 16), the line `thickness` thick (default 1) centered in it, inset by `indent` and
 * `end_indent`, rounded by `radius`, in `color`. Along the line it fills a bounded extent; the
 * `divider` metrics hold the defaults the layout kernel shares.
 */
export const dividerRenderer: BlockRenderer = {
  type: "divider",
  render(data, context, fill) {
    const { vertical, extent, line, indent, endIndent, radius, color } = divider(data);
    const [start, end] = vertical ? (["marginBlockStart", "marginBlockEnd"] as const) : (["marginInlineStart", "marginInlineEnd"] as const);
    const lineCss: Style = {
      ...(vertical ? { width: line } : { height: line }),
      flexShrink: 0,
      ...(indent > 0 ? { [start]: indent } : {}),
      ...(endIndent > 0 ? { [end]: endIndent } : {}),
      ...(radius !== undefined && radius > 0 ? { borderRadius: radius } : {}),
      backgroundColor: color,
    };
    return box(
      {
        ...sizing(fill, context, vertical ? { width: extent } : { height: extent }),
        display: "flex",
        flexDirection: vertical ? "row" : "column",
        justifyContent: "center",
      },
      [box(lineCss)],
    );
  },
};

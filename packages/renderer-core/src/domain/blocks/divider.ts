import type { BlockRenderer } from "../block-renderer.ts";
import { divider } from "../layout/metrics.ts";
import { box } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { Style } from "../render-tree.ts";

/**
 * Contract 2.0 `divider`, following Flutter `Divider` / `VerticalDivider`: a box `height` across the
 * line (default 16), the line `thickness` thick (default 1) centered in it, inset by `indent` and
 * `end_indent`, rounded by `radius`, in `color`. Along the line it fills a bounded extent; the
 * `divider` metrics hold the defaults the layout kernel shares. It has no text baseline.
 */
export const dividerRenderer: BlockRenderer = {
  type: "divider",
  layout: {
    // Along the line it fills a bounded extent; on an unbounded one (a direct row child, a column child
    // when vertical, a scroll along it) it is only its indents long. Across the line the box is exact.
    fill: (data) => (data.is_vertical === true ? { w: false, h: true } : { w: true, h: false }),
    // The box across the line; along it a direct row / column child is only its indents long (laid out unbounded).
    fixedMain(data, axis) {
      const { extent, indent, endIndent } = divider(data);
      return (axis === "h") === (data.is_vertical === true) ? extent : indent + endIndent;
    },
    hasNoBaseline: () => true,
  },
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

import { dataOf } from "../block-data.ts";
import type { Axis, RenderContext } from "../render-tree.ts";
import { resolveEdges } from "../style.ts";
import { containerBounds, fillsShare, flexOf, isFlex, sizeOf } from "./fill.ts";
import { cardMargin, divider, iconBlockSize, iconButtonMetrics, nonNegative, textButtonMetrics } from "./metrics.ts";

/**
 * How a row / column hands out its main axis to a packing `flexible`, ported from the Fractal
 * composer's render model (`layout.ts`).
 */

/** A loose `flexible` with no child, or a child not greedy on the main axis: Flutter packs it to its child. */
export function packs(block: unknown, axis: Axis): boolean {
  const node = dataOf(block);
  if (node?.type !== "flexible" || node.data.fit === "tight") return false;
  return node.data.child === undefined || !fillsShare(node.data.child, axis);
}

/**
 * The main-axis length a non-flex child of a stack laid out on `axis` renders with, when it is known
 * from its data alone (an exact size the CSS box keeps); `undefined` for anything else.
 */
export function fixedMain(block: unknown, axis: Axis): number | undefined {
  const node = dataOf(block);
  if (node === undefined) return undefined;
  const { type, data } = node;
  const length = axis === "v" ? sizeOf(data).height : sizeOf(data).width;
  switch (type) {
    case "container": {
      const margin = nonNegative(resolveEdges(data.margin));
      if (margin.top + margin.bottom + margin.start + margin.end > 0) return undefined;
      return containerBounds(data)[axis === "v" ? "h" : "w"].exact;
    }
    case "card": {
      // The frame includes the margin (Flutter `Card` wraps its `Material` in a `Padding`).
      if (length === undefined) return undefined;
      const margin = cardMargin(data);
      return length + (axis === "v" ? margin.top + margin.bottom : margin.start + margin.end);
    }
    case "icon_button": {
      const { frame } = iconButtonMetrics(data);
      return axis === "v" ? frame.height : frame.width;
    }
    case "text_button": {
      // Known from the data only along a `size` axis (fixedSize); otherwise the label decides.
      const { visual, frame } = textButtonMetrics(data);
      const exact = axis === "v" ? visual.height : visual.width;
      if (length === undefined || exact === undefined) return undefined;
      return Math.max(exact, axis === "v" ? frame.minHeight : frame.minWidth);
    }
    case "icon":
      return iconBlockSize(data);
    case "divider": {
      // The box across the line; along it a direct row / column child is only its indents long (laid out unbounded).
      const { extent, indent, endIndent } = divider(data);
      return (axis === "h") === (data.is_vertical === true) ? extent : indent + endIndent;
    }
    default:
      return undefined;
  }
}

/**
 * The slot extras of a row / column's children (laid out on `axis`, main axis bounded) that make a
 * loose `flexible` pack its following siblings right after its child, as Flutter `RenderFlex` does,
 * where CSS can do it exactly; `undefined` (flex-grow shares) everywhere else. Only a stack holding a
 * packing `flexible` gets a plan:
 *
 * - One flex child, loose: it hugs its child and shrinks to the space its siblings leave
 *   (`flexPacked`); they never shrink (`rigid`).
 * - Every non-flex child with a known main-axis length (`fixedMain`) and a non-negative spacing: each
 *   flex child's share is `flex / Σflex` of the stack minus those lengths and the gaps (`flexShare`).
 */
export function flexPlans(blocks: readonly unknown[], axis: Axis, spacing: number): Omit<RenderContext, "axis">[] | undefined {
  if (!blocks.some((block) => packs(block, axis))) return undefined;
  // Every non-flex child keeps its natural main-axis length (S17), so a single loose flex child packs.
  if (blocks.filter(isFlex).length === 1) {
    return blocks.map((block) => (isFlex(block) ? { flexPacked: true } : { rigid: true }));
  }
  const lengths = blocks.map((block) => (isFlex(block) ? 0 : fixedMain(block, axis)));
  if (spacing < 0 || lengths.some((length) => length === undefined)) return undefined;
  const fixed = lengths.reduce<number>((sum, length) => sum + (length ?? 0), 0) + spacing * (blocks.length - 1);
  const total = blocks.reduce<number>((sum, block) => sum + (isFlex(block) ? flexOf(dataOf(block)?.data ?? {}) : 0), 0);
  return blocks.map((block) =>
    isFlex(block) ? { flexShare: `calc((100% - ${fixed}px) * ${flexOf(dataOf(block)?.data ?? {})} / ${total})` } : { rigid: true },
  );
}

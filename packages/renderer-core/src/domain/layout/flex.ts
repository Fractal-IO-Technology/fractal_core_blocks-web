import { dataOf } from "../block-data.ts";
import type { Layout } from "../block-renderer.ts";
import type { Axis, RenderContext } from "../render-tree.ts";
import { flexOf } from "./fill.ts";

/**
 * How a row / column hands out its main axis to a packing `flexible`, ported from the Fractal
 * composer's render model (`layout.ts`). The children's answers (`isFlex`, `packs`, `fixedMain`)
 * come from their strategies, through the registry's `Layout`.
 */

/**
 * The slot extras of a row / column's children (laid out on `axis`, main axis bounded) that make a
 * loose `flexible` pack its following siblings right after its child, as Flutter `RenderFlex` does,
 * where CSS can do it exactly; `undefined` (flex-grow shares) everywhere else. Only a stack holding a
 * packing `flexible` (`Layout.packs`) gets a plan:
 *
 * - One flex child, loose: it hugs its child and shrinks to the space its siblings leave
 *   (`flexPacked`); they never shrink (`rigid`).
 * - Every non-flex child with a known main-axis length (`fixedMain`) and a non-negative spacing: each
 *   flex child's share is `flex / Σflex` of the stack minus those lengths and the gaps (`flexShare`).
 */
export function flexPlans(blocks: readonly unknown[], axis: Axis, spacing: number, layout: Layout): Omit<RenderContext, "axis">[] | undefined {
  const { isFlex } = layout;
  if (!blocks.some((block) => layout.packs(block, axis))) return undefined;
  // Every non-flex child keeps its natural main-axis length (S17), so a single loose flex child packs.
  if (blocks.filter(isFlex).length === 1) {
    return blocks.map((block) => (isFlex(block) ? { flexPacked: true } : { rigid: true }));
  }
  const lengths = blocks.map((block) => (isFlex(block) ? 0 : layout.fixedMain(block, axis)));
  if (spacing < 0 || lengths.some((length) => length === undefined)) return undefined;
  const fixed = lengths.reduce<number>((sum, length) => sum + (length ?? 0), 0) + spacing * (blocks.length - 1);
  const total = blocks.reduce<number>((sum, block) => sum + (isFlex(block) ? flexOf(dataOf(block)?.data ?? {}) : 0), 0);
  return blocks.map((block) =>
    isFlex(block) ? { flexShare: `calc((100% - ${fixed}px) * ${flexOf(dataOf(block)?.data ?? {})} / ${total})` } : { rigid: true },
  );
}

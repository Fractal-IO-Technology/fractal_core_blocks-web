import { dataOf } from "../block-data.ts";
import type { BlockData, BlockLayout, BlockRegistry, Layout } from "../block-renderer.ts";
import type { Axis, Fill } from "../render-tree.ts";
import { shownBlock } from "../shown-block.ts";
import { obj, str } from "../values.ts";
import { NO_FILL } from "./fill.ts";

/** A block's data and the layout its type's strategy declares, if any. */
interface LaidOut {
  readonly data: BlockData;
  readonly layout: BlockLayout | undefined;
}

/**
 * The kernel's layout questions bound to `registry` (`BlockRegistry.layout`): each one goes to the
 * `BlockLayout` of the block's type, and a type that does not answer it gets the default. A contract
 * block is asked with its data as iOS decodes it; a block of a type of your own with its raw data.
 */
export function layoutOf(registry: Pick<BlockRegistry, "get" | "size">): Layout {
  // Every question is about the block that is drawn: a `responsive` is seen through to the child it shows.
  const laidOut = (asked: unknown): LaidOut | undefined => {
    const { block } = shownBlock(asked, registry);
    const node = dataOf(block);
    if (node !== undefined) return { data: node.data, layout: registry.get(node.type)?.layout };
    const own = obj(block);
    const type = str(own?.type);
    return type === undefined ? undefined : { data: obj(own?.data) ?? {}, layout: registry.get(type)?.layout };
  };

  const layout: Layout = {
    fillOf(block: unknown, axis: Axis, flexChild = false): Fill {
      const node = laidOut(block);
      return node?.layout?.fill?.(node.data, axis, flexChild, layout) ?? NO_FILL;
    },
    mainFill(block, axis) {
      const fill = layout.fillOf(block, axis, true);
      return axis === "v" ? fill.h : fill.w;
    },
    isFlex: (block) => laidOut(block)?.layout?.flexChild === true,
    packs(block, axis) {
      const node = laidOut(block);
      return node?.layout?.packs?.(node.data, axis, layout) ?? false;
    },
    fixedMain(block, axis) {
      const node = laidOut(block);
      return node?.layout?.fixedMain?.(node.data, axis, layout);
    },
    hasNoBaseline(block) {
      const node = laidOut(block);
      return node?.layout?.hasNoBaseline?.(node.data, layout) ?? false;
    },
    scrollsAlong(block, dim) {
      const node = laidOut(block);
      return node?.layout?.scrollsAlong?.(node.data, dim, layout) ?? false;
    },
    holdsPinInput(block) {
      const node = laidOut(block);
      return node?.layout?.holdsPinInput?.(node.data, layout) ?? false;
    },
    hugs: (type) => registry.get(type)?.layout?.hugsChild === true,
  };
  return layout;
}

import { dataOf } from "./block-data.ts";
import type { BlockRegistry } from "./block-renderer.ts";
import { NO_FILL, fillOf } from "./layout/fill.ts";
import { cappedAtParent, rigid, stretchedAcross, tightened, withCaps } from "./layout/placement.ts";
import { withSlotDefaults } from "./layout/slot-defaults.ts";
import type { BoxPart, RenderContext } from "./render-tree.ts";
import { obj, str } from "./values.ts";

/**
 * The render model of `block` (`{ type, data }`) laid out in `context`, or `null` when the block
 * renders nothing: anything that is not a block, or a type without a renderer in `registry`. The
 * renderer draws the block; the context then places its part (Fractal composer `renderBlock`).
 */
export function renderBlock(block: unknown, context: RenderContext, registry: BlockRegistry): BoxPart | null {
  const model = blockModel(block, context, registry);
  if (model === null) return null;
  const part = cappedAtParent(model, block, context);
  const tight = context.tightW !== true && context.tightH !== true ? part : tightened(part, context);
  const stretched = context.stretchCross === true ? stretchedAcross(tight, context) : tight;
  const placed = context.capW === undefined && context.capH === undefined ? stretched : withCaps(stretched, context);
  const top = context.noBaseline === true ? { ...placed, style: { ...placed.style, alignSelf: "flex-start" } } : placed;
  return context.rigid === true ? rigid(top) : top;
}

/**
 * The part the registry's renderer draws for `block`. A contract block gets its data as iOS decodes
 * it, the slot defaults its parent gives, and its fill (composer `blockModel`). A type of your own,
 * which `@fractalio/spec` does not know, gets its data as it is and no fill.
 */
function blockModel(block: unknown, context: RenderContext, registry: BlockRegistry): BoxPart | null {
  const node = dataOf(block);
  if (node === undefined) return ownModel(block, context, registry);
  const type = node.type;
  const renderer = registry.get(type);
  if (renderer === undefined) return null;
  const data = context.slotDefaults === undefined ? node.data : withSlotDefaults(type, node.data, context.slotDefaults);
  const { axis } = context;
  const fill = fillOf(block, axis, context.flexChild === true);
  return renderer.render(data, context, fill);
}

/** A block of a type of your own: its raw data, no fill. */
function ownModel(block: unknown, context: RenderContext, registry: BlockRegistry): BoxPart | null {
  const node = obj(block);
  const type = str(node?.type);
  const renderer = type === undefined ? undefined : registry.get(type);
  return renderer === undefined ? null : renderer.render(obj(node?.data) ?? {}, context, NO_FILL);
}

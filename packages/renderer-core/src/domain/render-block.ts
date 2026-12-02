import type { BlockRegistry } from "./block-renderer.ts";
import type { BoxPart, RenderContext } from "./render-tree.ts";
import { obj, str } from "./values.ts";

/**
 * The part tree of `block` (`{ type, data }`) laid out in `context`: the registry's renderer for
 * its type draws it. Anything that is not a block, or a type without a renderer, draws nothing.
 */
export function renderBlock(block: unknown, context: RenderContext, registry: BlockRegistry): BoxPart | null {
  const node = obj(block);
  const type = str(node?.type);
  if (type === undefined) return null;
  const renderer = registry.get(type);
  return renderer === undefined ? null : renderer.render(obj(node?.data) ?? {}, context);
}

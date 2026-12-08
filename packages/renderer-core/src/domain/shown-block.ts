import type { BlockRegistry } from "./block-renderer.ts";
import { obj, str } from "./values.ts";

/** The block a screen draws where `block` is, and the keys that lead to it from `block`'s data (none when it draws itself). */
export interface ShownBlock {
  /** `undefined` when a block that stands for another one has none to show. */
  readonly block: unknown;
  readonly keys: readonly string[];
}

/**
 * The block drawn where `block` is: `block` itself, unless its type's renderer stands for one of its
 * nested blocks (`BlockRenderer.standsFor`, a `responsive`), which is then drawn in its place, with
 * the context `block` was given. The layout asks its questions about the shown block too, so a
 * parent never notices the block in between. A host uses `keys` to give the shown block its own
 * path in the document.
 */
export function shownBlock(block: unknown, registry: Pick<BlockRegistry, "get" | "size">): ShownBlock {
  const keys: string[] = [];
  let shown = block;
  for (;;) {
    const node = obj(shown);
    const type = str(node?.type);
    const standsFor = type === undefined ? undefined : registry.get(type)?.standsFor;
    if (standsFor === undefined) return { block: shown, keys };
    const data = obj(node?.data) ?? {};
    const key = standsFor(data, registry.size);
    if (key === undefined) return { block: undefined, keys };
    keys.push(key);
    shown = data[key];
  }
}

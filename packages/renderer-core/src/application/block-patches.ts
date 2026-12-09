import { holdsValue } from "../domain/interaction/input-blocks.ts";
import type { LooseData } from "../domain/values.ts";
import { blockAt, blocksOf, formatBlockPath, isWithin, withBlockData } from "./block-tree.ts";
import type { BlockPath } from "./block-tree.ts";

/** One block's state from the user (the value an input holds), as a data patch merged over the block, by its path. */
export interface BlockPatch {
  readonly path: BlockPath;
  readonly data: LooseData;
}

/** The patches of a screen, keyed by the dotted form of their path (`formatBlockPath`). */
export type BlockPatches = ReadonlyMap<string, BlockPatch>;

/** `root` with each patch merged over the data of the block at its path, in order. Pure. */
export function applyPatches(root: unknown, patches: BlockPatches): unknown {
  let drawn = root;
  for (const { path, data } of patches.values()) drawn = withBlockData(drawn, path, data);
  return drawn;
}

/** The patches outside the block at `at`: what stays when that block is replaced whole (a `replace` message). */
export function patchesOutside(patches: BlockPatches, at: BlockPath): Map<string, BlockPatch> {
  return new Map([...patches].filter(([, patch]) => !isWithin(patch.path, at)));
}

/**
 * The patches once a `set` changed the block at `at` (`@fractalio/spec` README, "What a listening
 * block does": a `set` keeps what the user typed or chose). `before` is the root drawn before the
 * set, `after` the root it gives, without patches.
 *
 * Patches outside the block stay. Inside it, only inputs with an `id` keep their value: each one
 * follows its `id` to the first block, in document order, of the same type with that `id` (a `set`
 * may move it, replacing `children`), and is dropped when that block can no longer hold the value
 * (a `dropdown_menu` without the entry the user selected shows the payload's selection). The
 * changed block's own value is dropped when `ownValueSet`: the `set` named the key that gives it.
 * Pure.
 */
export function patchesAfterSet(patches: BlockPatches, before: unknown, after: unknown, at: BlockPath, ownValueSet: boolean): Map<string, BlockPatch> {
  const userValues = new Map<string, { readonly type: string; readonly data: LooseData }>();
  for (const { path, type, data } of blocksWithin(before, at)) {
    const patch = patches.get(formatBlockPath(path));
    const id = typeof data.id === "string" ? data.id : undefined;
    if (patch === undefined || id === undefined || userValues.has(id) || (ownValueSet && path.length === at.length)) continue;
    userValues.set(id, { type, data: patch.data });
  }
  const kept = patchesOutside(patches, at);
  for (const { path, type, data } of blocksWithin(after, at)) {
    const id = typeof data.id === "string" ? data.id : undefined;
    const value = id === undefined ? undefined : userValues.get(id);
    if (id === undefined || value === undefined || value.type !== type || !holdsValue(type, data, value.data)) continue;
    kept.set(formatBlockPath(path), { path, data: value.data });
    userValues.delete(id);
  }
  return kept;
}

/** The blocks of the block at `at` below `root`, itself first, in document order, with their paths from `root`. */
function blocksWithin(root: unknown, at: BlockPath) {
  return blocksOf(blockAt(root, at)).map((entry) => ({ ...entry, path: [...at, ...entry.path] }));
}

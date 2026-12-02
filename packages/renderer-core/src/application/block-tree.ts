import { obj } from "../domain/values.ts";
import type { LooseData } from "../domain/values.ts";

/** One step down a block tree: the data key that holds the block, and its position when that key holds a list. */
export interface BlockPathSegment {
  readonly key: string;
  readonly index?: number;
}

/** Where a block sits below the screen's root block (the Fractal composer's `BlockPath`); `[]` is the root. */
export type BlockPath = readonly BlockPathSegment[];

/** One block of a tree: where it sits, its `type` and its `data`. */
export interface BlockEntry {
  readonly path: BlockPath;
  readonly type: string;
  readonly data: LooseData;
}

/** The dotted form of a path (`children.0.child`, `root` for the root), usable as a key. */
export function formatBlockPath(path: BlockPath): string {
  if (path.length === 0) return "root";
  return path.map((segment) => (segment.index === undefined ? segment.key : `${segment.key}.${segment.index}`)).join(".");
}

/** A block's `type`, or `undefined` for anything that is not a block (an object with a string `type` and an object `data`). */
export function blockTypeOf(block: unknown): string | undefined {
  const type = obj(block)?.type;
  return typeof type === "string" && obj(obj(block)?.data) !== undefined ? type : undefined;
}

/** A block's `data`, or `undefined` for anything that is not a block. */
export function blockDataOf(block: unknown): LooseData | undefined {
  return blockTypeOf(block) === undefined ? undefined : obj(obj(block)?.data);
}

/** A block's `data.id` when it is a string. */
export function blockIdOf(block: unknown): string | undefined {
  const id = blockDataOf(block)?.id;
  return typeof id === "string" ? id : undefined;
}

/**
 * The block a slot of `block` holds: `data[key]`, or `data[key][index]` for a list slot. `undefined`
 * when that value is not a block, as the composer's editor tree skips it.
 */
export function slotBlock(block: unknown, slot: BlockPathSegment): unknown {
  const value = obj(obj(block)?.data)?.[slot.key];
  const child = slot.index === undefined ? (Array.isArray(value) ? undefined : value) : Array.isArray(value) ? value[slot.index] : undefined;
  return blockTypeOf(child) === undefined ? undefined : child;
}

/** The block at `path` below `root` (`root` itself for `[]`), or `undefined` when the path leads to no block. */
export function blockAt(root: unknown, path: BlockPath): unknown {
  let block: unknown = blockTypeOf(root) === undefined ? undefined : root;
  for (const segment of path) {
    if (block === undefined) return undefined;
    block = slotBlock(block, segment);
  }
  return block;
}

/**
 * Every block of the tree below `root`, depth first, root first: each data value that is a block,
 * or a list holding blocks, is a slot of its block.
 */
export function blocksOf(root: unknown): BlockEntry[] {
  const found: BlockEntry[] = [];
  const visit = (block: unknown, path: BlockPath): void => {
    const type = blockTypeOf(block);
    const data = blockDataOf(block);
    if (type === undefined || data === undefined) return;
    found.push({ path, type, data });
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value)) value.forEach((item, index) => visit(item, [...path, { key, index }]));
      else visit(value, [...path, { key }]);
    }
  };
  visit(root, []);
  return found;
}

/**
 * `root` with `patch` merged over the data of the block at `path` (shallow, `patch` wins). Pure: the
 * blocks along the path are copied and every other block is shared. `root` itself when the path
 * leads to no block.
 */
export function withBlockData(root: unknown, path: BlockPath, patch: LooseData): unknown {
  const data = blockDataOf(root);
  if (data === undefined) return root;
  const [segment, ...rest] = path;
  if (segment === undefined) return { ...obj(root), data: { ...data, ...patch } };
  const child = slotBlock(root, segment);
  if (child === undefined) return root;
  const patched = withBlockData(child, rest, patch);
  if (patched === child) return root;
  const slot = data[segment.key];
  const value = segment.index === undefined || !Array.isArray(slot) ? patched : slot.map((item: unknown, index) => (index === segment.index ? patched : item));
  return { ...obj(root), data: { ...data, [segment.key]: value } };
}

/** Whether `path` is `ancestor` or leads below it. */
export function isWithin(path: BlockPath, ancestor: BlockPath): boolean {
  return ancestor.length <= path.length && ancestor.every((segment, index) => segment.key === path[index]?.key && segment.index === path[index]?.index);
}

/**
 * `root` with the block at `path` replaced by `block`, whole (`block` itself for `[]`). Pure: the
 * blocks along the path are copied and every other block is shared. `root` itself when the path
 * leads to no block.
 */
export function withBlock(root: unknown, path: BlockPath, block: unknown): unknown {
  const [segment, ...rest] = path;
  if (segment === undefined) return blockTypeOf(root) === undefined ? root : block;
  const child = slotBlock(root, segment);
  if (child === undefined) return root;
  const data = blockDataOf(root) ?? {};
  const slot = data[segment.key];
  const replaced = withBlock(child, rest, block);
  const value = segment.index === undefined || !Array.isArray(slot) ? replaced : slot.map((item: unknown, index) => (index === segment.index ? replaced : item));
  return { ...obj(root), data: { ...data, [segment.key]: value } };
}

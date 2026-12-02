/** One step down a block tree: the data key that holds the block, and its position when that key holds a list. */
export interface BlockPathSegment {
  readonly key: string;
  readonly index?: number;
}

/** Where a block sits below the screen's root block (the Fractal composer's `BlockPath`); `[]` is the root. */
export type BlockPath = readonly BlockPathSegment[];

/** The dotted form of a path (`children.0.child`, `root` for the root), usable as a React key. */
export function formatBlockPath(path: BlockPath): string {
  if (path.length === 0) return "root";
  return path.map((segment) => (segment.index === undefined ? segment.key : `${segment.key}.${segment.index}`)).join(".");
}

/**
 * The block a slot of `block` holds: `data[key]`, or `data[key][index]` for a list slot. `undefined`
 * when that value is not a block (an object with a string `type` and an object `data`), as the
 * composer's editor tree skips it.
 */
export function slotBlock(block: unknown, slot: BlockPathSegment): unknown {
  const data = recordOf(recordOf(block)?.data);
  if (data === undefined) return undefined;
  const value = data[slot.key];
  if (slot.index === undefined) return Array.isArray(value) ? undefined : blockOrUndefined(value);
  return Array.isArray(value) ? blockOrUndefined(value[slot.index]) : undefined;
}

/** A block's `data.id` when it is a string. */
export function blockIdOf(block: unknown): string | undefined {
  const id = recordOf(recordOf(block)?.data)?.id;
  return typeof id === "string" ? id : undefined;
}

/** A block's `type`, or `undefined` for anything that is not a block. */
export function blockTypeOf(block: unknown): string | undefined {
  const type = recordOf(block)?.type;
  return typeof type === "string" ? type : undefined;
}

function blockOrUndefined(value: unknown): unknown {
  return blockTypeOf(value) !== undefined && recordOf(recordOf(value)?.data) !== undefined ? value : undefined;
}

function recordOf(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : undefined;
}

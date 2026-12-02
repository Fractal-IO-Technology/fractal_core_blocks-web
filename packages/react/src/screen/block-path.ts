import type { BlockPathSegment } from "@fractalio/renderer-core";

/*
 * The path types and their dotted form live in the core, which keys block state by them
 * (`ActionScreenState`); they are re-exported here for the screen's frames.
 */
export { formatBlockPath } from "@fractalio/renderer-core";
export type { BlockPath, BlockPathSegment } from "@fractalio/renderer-core";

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

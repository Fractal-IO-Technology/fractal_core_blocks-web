import { resolveSet } from "@fractalio/spec";
import type { ListenScope, SetError } from "@fractalio/spec";
import { blockProblem } from "../block-data.ts";
import type { LooseData } from "../values.ts";

export type { ListenScope, SetError, SetErrorCode } from "@fractalio/spec";

/** A block as `set` reads and writes it: its `type` and its `data`. */
export interface SetBlock {
  readonly type: string;
  readonly data: LooseData;
}

/** The block a `set` gives, or why it fails; on a failure nothing changes. */
export type SetResult = { readonly ok: true; readonly block: SetBlock } | { readonly ok: false; readonly error: SetError };

/**
 * Applies the `set` of a `listens` entry to `block` (`@fractalio/spec` README, "`set`"): every
 * value is resolved against `scope` (`values` and `event`), the keys it names are replaced in the
 * block's data, and the block that results is judged as a renderer judges any block.
 *
 * Resolving is the spec's own `resolveSet`: `$value` and `$format` with the binding path rules,
 * numbers as ECMAScript's `Number::toString` writes them, `{{` and `}}`, code point scanning, and
 * the `SET_PATH_NOT_FOUND`, `SET_NOT_TEXT` and `SET_FORMAT_INVALID` failures. The judgement is this
 * renderer's, not the reference's closed schema: as for a response's root block (`blockProblem`),
 * only a key of the wrong JSON type or outside its enumeration fails (`SET_TYPE_MISMATCH`), and a
 * key the renderer does not know is ignored, so a `set` that only adds one is applied. Pure: neither
 * argument is modified.
 */
export function applySet(block: SetBlock, set: LooseData, scope: ListenScope): SetResult {
  const resolved = resolveSet({ ...set }, scope);
  if (!resolved.ok) return resolved;
  const result: SetBlock = { type: block.type, data: { ...block.data, ...resolved.data } };
  const problem = blockProblem(result, "the block that results");
  return problem === undefined ? { ok: true, block: result } : { ok: false, error: { code: "SET_TYPE_MISMATCH", message: `${problem}.` } };
}

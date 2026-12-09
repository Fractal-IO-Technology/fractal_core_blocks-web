import { deprecatedKeysOf, iosBlockDataSchemas } from "@fractalio/spec";
import { IOS_BLOCK_TYPES } from "@fractalio/spec/block-types";
import type { IosBlockType } from "@fractalio/spec/block-types";
import type { BlockData } from "./block-renderer.ts";
import { obj, str } from "./values.ts";

/** A block's `data`, as the block renderers read it. */
export type Data = BlockData;

/** A block's type and its data as iOS decodes it; `undefined` for anything that is not a contract block. */
export function dataOf(block: unknown): { type: string; data: Data } | undefined {
  const node = obj(block);
  const type = str(node?.type);
  if (type === undefined || !(IOS_BLOCK_TYPES as readonly string[]).includes(type)) return undefined;
  return { type, data: decoded(type as IosBlockType, obj(node?.data) ?? {}) };
}

/**
 * The block types whose readers take each key on its own (odd/tasks/avatar-block.md S15): a key of
 * the wrong type counts as absent and its default applies, and the block never empties or fails as
 * a whole, unlike the strict decode iOS applies to the older blocks.
 */
const PER_KEY: ReadonlySet<string> = new Set(["avatar", "avatar_group"]);

type ParseResult = { success: true } | { success: false; error: { issues: readonly { code: string }[] } };
const decodedData = new WeakMap<Data, Data>();
const EMPTY: Data = {};

/**
 * `data` as iOS decodes it: when one of its own keys has the wrong JSON type (a `spacing` of "wide"),
 * the strict decode fails and iOS draws the block with empty data, so no children and the default size.
 * Child blocks are left out of the check (each one decodes on its own), and so is a template value
 * still holding a `$bind`, which is checked once substituted.
 */
function decoded(type: IosBlockType, data: Data): Data {
  if (PER_KEY.has(type)) return data;
  const known = decodedData.get(data);
  if (known !== undefined) return known;
  // Key by key, and only a JSON type mismatch: iOS's Codable fails on those, not on a value out of the
  // contract's range or on cross-key rules (schema refinements), which it reads leniently. Deprecated
  // keys are ignored by the renderers, so they never fail a block.
  const shape = iosBlockDataSchemas[type].shape as Record<string, { safeParse(value: unknown): ParseResult } | undefined>;
  const deprecated = deprecatedKeysOf(type);
  const valid = Object.entries(data).every(([key, value]) => {
    if (deprecated.includes(key) || isBlockValue(value) || JSON.stringify(value)?.includes('"$bind"') === true) return true;
    const result = shape[key]?.safeParse(value);
    return result === undefined || result.success || !result.error.issues.some((issue) => issue.code === "invalid_type");
  });
  const result = valid ? data : EMPTY;
  decodedData.set(data, result);
  return result;
}

/**
 * Why a block cannot stand as a screen's root, or `undefined` when it can. The spec's receiver rules
 * apply (README "Versioning": unknown keys are ignored, a nested block of an unknown type is
 * skipped), so only the root itself is checked, the way the Android renderer refuses a response
 * screen: it must be a contract block, and none of its own keys may hold a value of the wrong JSON
 * type or outside its enumeration (deprecated keys included: they are still part of the contract).
 * Child blocks and `$bind` values are not checked.
 */
export function rootBlockProblem(block: unknown): string | undefined {
  return blockProblem(block, "the root block");
}

/**
 * Why `block` cannot be drawn, judged as {@link rootBlockProblem} judges a root block, or
 * `undefined` when it can. `subject` names the block in the reason ("the root block").
 */
export function blockProblem(block: unknown, subject: string): string | undefined {
  const node = obj(block);
  const type = str(node?.type);
  if (type === undefined || !(IOS_BLOCK_TYPES as readonly string[]).includes(type)) return `${subject}'s type ${JSON.stringify(node?.type)} is not a block type of the contract`;
  const data = node?.data === undefined ? {} : obj(node.data);
  if (data === undefined) return `${subject}'s data is not an object`;
  if (PER_KEY.has(type)) return undefined;
  const shape = iosBlockDataSchemas[type as IosBlockType].shape as Record<string, { safeParse(value: unknown): ParseResult } | undefined>;
  const refused = Object.entries(data).find(([key, value]) => {
    if (isBlockValue(value) || JSON.stringify(value)?.includes('"$bind"') === true) return false;
    const result = shape[key]?.safeParse(value);
    return result !== undefined && !result.success && result.error.issues.some((issue) => ROOT_REFUSALS.includes(issue.code));
  });
  return refused === undefined ? undefined : `${subject}'s '${refused[0]}' has a value of the wrong type or outside its enumeration`;
}

/** What makes a root key undecodable: a wrong JSON type, or a value outside an enumeration. */
const ROOT_REFUSALS: readonly string[] = ["invalid_type", "invalid_value"];

/** A child block slot's value: a block or a list of blocks. */
function isBlockValue(value: unknown): boolean {
  const isBlock = (entry: unknown) => typeof obj(entry)?.type === "string";
  return Array.isArray(value) ? value.length > 0 && value.every(isBlock) : isBlock(value);
}

/**
 * Safe readers for block data. A screen can hold invalid data (a number where a string belongs, a
 * missing object), and a block still renders, so no renderer assumes the shape of its data.
 */

/** Block data as the JSON holds it, before any check. */
export type LooseData = Readonly<Record<string, unknown>>;

/** A non-empty string, otherwise `undefined`. */
export function str(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** A finite number, otherwise `undefined`. */
export function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** A plain object, otherwise `undefined`. */
export function obj(value: unknown): LooseData | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as LooseData) : undefined;
}

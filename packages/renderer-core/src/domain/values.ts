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

/**
 * The WHATWG `URL` constructor, which every runtime the renderer targets has (browsers, Node, Deno,
 * Bun). The core compiles without the DOM and Node type libraries, so it declares only what it uses.
 */
declare const URL: new (url: string) => unknown;

/** A string that parses as an absolute URL, otherwise `undefined`. */
export function url(value: unknown): string | undefined {
  const text = str(value);
  if (text === undefined) return undefined;
  try {
    new URL(text);
    return text;
  } catch {
    return undefined;
  }
}

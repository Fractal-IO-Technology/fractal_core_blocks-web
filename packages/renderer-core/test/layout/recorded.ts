/**
 * Reads the characterization cases recorded from the Fractal composer's own layout functions
 * (`composer-*.json`, recorded at fractal-composer be52e31 with `@fractalio/spec` 2.3.2, the
 * version the render snapshots use). Each case names a function, its arguments and the composer's result. A
 * block argument can point into the file's `corpus` (`{ "$corpus": index }`); `undefined` and
 * `Infinity`, which JSON cannot hold, are recorded as `"<undefined>"` and `"Infinity"`.
 */
import { expect } from "vitest";

export interface RecordedCase {
  readonly fn: string;
  readonly args: readonly unknown[];
  readonly out: unknown;
}

export interface Recorded {
  readonly about: string;
  readonly corpus: readonly unknown[];
  readonly cases: readonly RecordedCase[];
}

const UNDEFINED = "<undefined>";

/** `value` as the recording wrote it, key order included. */
export function encode(value: unknown): string {
  return JSON.stringify(value, (_key, entry: unknown) => (entry === Infinity ? "Infinity" : entry === undefined ? UNDEFINED : entry)) ?? JSON.stringify(UNDEFINED);
}

/** A fresh copy of a case's arguments, corpus blocks resolved. */
export function argsOf(recorded: Recorded, entry: RecordedCase): unknown[] {
  return JSON.parse(JSON.stringify(entry.args), (_key, value: unknown) => {
    if (value === UNDEFINED) return undefined;
    const ref = typeof value === "object" && value !== null && !Array.isArray(value) ? (value as { $corpus?: unknown }).$corpus : undefined;
    return typeof ref === "number" ? (JSON.parse(JSON.stringify(recorded.corpus[ref] ?? null)) as unknown) : value;
  }) as unknown[];
}

/** The cases of `recorded`, grouped by function name in recording order. */
export function byFunction(recorded: Recorded): Map<string, RecordedCase[]> {
  const groups = new Map<string, RecordedCase[]>();
  for (const entry of recorded.cases) groups.set(entry.fn, [...(groups.get(entry.fn) ?? []), entry]);
  return groups;
}

/** Calls `fn` with the case's arguments and expects the composer's result, deeply and as JSON (key order). */
export function expectRecorded(recorded: Recorded, entry: RecordedCase, fn: (...args: never[]) => unknown): void {
  const actual = (fn as (...args: unknown[]) => unknown)(...argsOf(recorded, entry));
  expect(JSON.parse(encode(actual))).toEqual(entry.out);
  expect(encode(actual)).toBe(JSON.stringify(entry.out));
}

/** A short label for a case: its function and arguments, cut to stay readable. */
export function label(entry: RecordedCase): string {
  const args = JSON.stringify(entry.args);
  return `${entry.fn}(${args.length > 160 ? `${args.slice(0, 157)}...` : args.slice(1, -1)})`;
}

import cases from "@fractalio/spec/conformance/1.0/set-cases.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { applySet } from "../../src/domain/listen/index.ts";
import type { ListenScope } from "../../src/domain/listen/index.ts";

interface SetCase {
  readonly id: string;
  readonly block: { readonly type: string; readonly data: Readonly<Record<string, unknown>> };
  readonly set: Readonly<Record<string, unknown>>;
  readonly scope: ListenScope;
  readonly expect?: unknown;
  readonly expect_error?: string;
}

const all = cases as readonly SetCase[];

/**
 * The cases the reference implementation rejects only because the block that results has a key the
 * closed schema does not know. A renderer ignores a key it does not know (`@fractalio/spec` README,
 * "`set`": "a `set` that only adds an unknown key is applied by a renderer and rejected by the
 * reference implementation"), so it applies them, as the iOS renderer does.
 */
const APPLIED_BY_A_RENDERER: readonly string[] = ["S.unknown-key", "S.set-key-named-like-a-binding", "S.set-key-named-like-a-format"];

describe("set-cases.json conformance (@fractalio/spec 1.0)", () => {
  const applied = all.filter((c) => c.expect !== undefined);
  const refused = all.filter((c) => c.expect_error !== undefined && !APPLIED_BY_A_RENDERER.includes(c.id));
  const unknownKey = all.filter((c) => APPLIED_BY_A_RENDERER.includes(c.id));

  it("has the 45 cases, 30 of them applied, this suite was written against", () => {
    expect(all).toHaveLength(45);
    expect(applied).toHaveLength(30);
    expect(refused).toHaveLength(12);
    expect(unknownKey.map((c) => c.expect_error)).toEqual(["SET_TYPE_MISMATCH", "SET_TYPE_MISMATCH", "SET_TYPE_MISMATCH"]);
  });

  it.each(applied.map((c) => [c.id, c] as const))("gives the block %s expects", (_id, c) => {
    expect(applySet(c.block, c.set, c.scope)).toEqual({ ok: true, block: c.expect });
  });

  it.each(refused.map((c) => [c.id, c] as const))("fails %s with its code, changing nothing", (_id, c) => {
    const before: unknown = JSON.parse(JSON.stringify(c.block));
    const result = applySet(c.block, c.set, c.scope);

    expect(result.ok ? undefined : result.error.code).toBe(c.expect_error);
    expect(c.block).toEqual(before);
  });

  it.each(unknownKey.map((c) => [c.id, c] as const))("applies %s, whose only fault is an unknown key, as a renderer must", (_id, c) => {
    const result = applySet(c.block, c.set, c.scope);

    expect(result).toEqual({ ok: true, block: { type: c.block.type, data: { ...c.block.data, ...c.set } } });
  });
});

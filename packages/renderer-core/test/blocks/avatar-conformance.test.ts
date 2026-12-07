import cases from "@fractalio/spec/conformance/1.0/cases.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { rootBlockProblem } from "../../src/domain/block-data.ts";
import { ROOT_CONTEXT, defaultRegistry, renderBlock } from "../../src/index.ts";

/**
 * The `AV.*` and `AG.*` cases of the spec's `cases.json` (contract 2.5.0, issue #21). `cases.json`
 * gives the producer's verdict; a renderer treats the `invalid` payloads the same way on every
 * platform (odd/tasks/avatar-block.md S15): an unknown key is ignored, a known key with a wrong
 * type, an out-of-range value or an unknown enum value counts as absent, and neither block fails as
 * a whole. So every case draws, and an invalid one draws what the same block draws without the
 * offending value.
 */
interface Case {
  readonly id: string;
  readonly kind: string;
  readonly expect: "valid" | "invalid";
  readonly block: { readonly type: string; readonly data: unknown };
}

const SUITE = (cases as readonly Case[]).filter((entry) => /^A[VG]\./.test(entry.id));
const drawn = (block: unknown): string => JSON.stringify(renderBlock(block, ROOT_CONTEXT, defaultRegistry));

/** For each invalid case: the block it must draw as, with the offending key left out (S15). */
const WITHOUT_THE_OFFENDING_VALUE: Readonly<Record<string, unknown>> = {
  "AV.size.unknown": { type: "avatar", data: {} },
  "AV.size.points_as_name": { type: "avatar", data: {} },
  "AV.corner_radius.negative": { type: "avatar", data: { shape: "rect" } },
  "AV.shape.capsule": { type: "avatar", data: {} },
  "AV.status.unknown": { type: "avatar", data: {} },
  "AV.verified.string": { type: "avatar", data: {} },
  "AV.initials.null": { type: "avatar", data: {} },
  "AV.ring_color.hex8": { type: "avatar", data: {} },
  "AV.common.padding": { type: "avatar", data: {} },
  "AV.common.corner_radii": { type: "avatar", data: {} },
  "AV.unknown_key": { type: "avatar", data: {} },
  "AV.size.unknown_key": { type: "avatar", data: {} },
  "AV.retired.avatar_size": { type: "avatar", data: {} },
  "AV.retired.side": { type: "avatar", data: {} },
  "AG.children.missing": { type: "avatar_group", data: { control_size: "sm", children: [] } },
  "AG.size.lg": { type: "avatar_group", data: { children: [] } },
  "AG.size.2xl": { type: "avatar_group", data: { children: [] } },
  "AG.max_avatars.1": { type: "avatar_group", data: { children: [] } },
  "AG.max_avatars.fraction": { type: "avatar_group", data: { children: [] } },
  "AG.total_count.negative": { type: "avatar_group", data: { children: [] } },
  "AG.child.not_avatar": { type: "avatar_group", data: { children: [] } },
  "AG.child.bad_avatar": { type: "avatar_group", data: { children: [{ type: "avatar", data: {} }] } },
  "AG.child.no_wrapper": { type: "avatar_group", data: { children: [] } },
  "AG.common.spacing": { type: "avatar_group", data: { children: [] } },
  "AG.retired.max": { type: "avatar_group", data: { children: [] } },
  "AG.retired.total": { type: "avatar_group", data: { children: [] } },
  "AG.common.size": { type: "avatar_group", data: { children: [] } },
};

describe("AV.* and AG.* conformance cases (@fractalio/spec 2.5.0)", () => {
  it("has the 52 cases, 25 of them valid, this suite was written against", () => {
    expect(SUITE).toHaveLength(52);
    expect(SUITE.filter((entry) => entry.expect === "valid")).toHaveLength(25);
    expect(SUITE.filter((entry) => entry.expect === "invalid")).toHaveLength(27);
  });

  it.each(SUITE.map((entry) => [entry.id, entry] as const))("%s draws and is not refused as a screen's root", (_id, entry) => {
    const part = renderBlock(entry.block, ROOT_CONTEXT, defaultRegistry);
    expect(part).not.toBeNull();
    expect(rootBlockProblem(entry.block)).toBeUndefined();
  });

  const invalid = SUITE.filter((entry) => entry.expect === "invalid");

  it("knows what every invalid case draws as", () => {
    expect(Object.keys(WITHOUT_THE_OFFENDING_VALUE).sort()).toEqual(invalid.map((entry) => entry.id).sort());
  });

  it.each(invalid.map((entry) => [entry.id, entry] as const))("%s draws as the block without the offending value (S15)", (id, entry) => {
    expect(drawn(entry.block)).toBe(drawn(WITHOUT_THE_OFFENDING_VALUE[id]));
  });
});

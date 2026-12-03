/**
 * Block decoding, ported from the Fractal composer (`src/lib/ios-blocks/render/layout.ts`): a block's
 * `data` as iOS decodes it, where one key of the wrong JSON type empties the whole block.
 */
import { describe, expect, it } from "vitest";
import { dataOf, rootBlockProblem } from "../src/domain/block-data.ts";

const text = (value: unknown) => ({ type: "text", data: { text: value } });

describe("dataOf", () => {
  it("reads a valid block as its type and its own data object", () => {
    const data = { spacing: 8, main_axis_alignment: "center" };
    expect(dataOf({ type: "column", data })).toEqual({ type: "column", data });
    expect(dataOf({ type: "column", data })?.data).toBe(data);
  });

  it("reads a block without data as empty data", () => {
    expect(dataOf({ type: "divider" })).toEqual({ type: "divider", data: {} });
  });

  it("is undefined for a type the contract does not know", () => {
    expect(dataOf({ type: "slider", data: {} })).toBeUndefined();
  });

  it("is undefined for anything that is not a block", () => {
    expect(dataOf(undefined)).toBeUndefined();
    expect(dataOf(null)).toBeUndefined();
    expect(dataOf("text")).toBeUndefined();
    expect(dataOf([text("A")])).toBeUndefined();
    expect(dataOf({ data: { text: "A" } })).toBeUndefined();
    expect(dataOf({ type: 3, data: {} })).toBeUndefined();
  });

  it("empties the data when one key has the wrong JSON type", () => {
    expect(dataOf({ type: "column", data: { spacing: "wide", children: [text("A")] } })).toEqual({ type: "column", data: {} });
    expect(dataOf(text(3))).toEqual({ type: "text", data: {} });
  });

  it("keeps a value that has the right JSON type but breaks another rule", () => {
    const data = { main_axis_alignment: "sideways", spacing: -5 };
    expect(dataOf({ type: "column", data })?.data).toBe(data);
  });

  it("keeps a key the contract does not know", () => {
    const data = { spacing: 8, note: 3 };
    expect(dataOf({ type: "column", data })?.data).toBe(data);
  });

  it("skips deprecated keys", () => {
    const data = { padding: "wide", spacing: 4 };
    expect(dataOf({ type: "column", data })?.data).toBe(data);
  });

  it("skips a template value still holding a $bind, however deep", () => {
    const data = { text: { $bind: "title" }, style: { font_size: { $bind: "size" } } };
    expect(dataOf({ type: "text", data })?.data).toBe(data);
  });

  it("skips nested child blocks, which decode on their own", () => {
    const single = { child: text(3) };
    const list = { children: [text("A"), text(3)] };
    expect(dataOf({ type: "container", data: single })?.data).toBe(single);
    expect(dataOf({ type: "column", data: list })?.data).toBe(list);
  });

  it("checks an empty child list like any other value", () => {
    const data = { children: [] };
    expect(dataOf({ type: "column", data })?.data).toBe(data);
  });

  it("decodes the same data object once", () => {
    const data: Record<string, unknown> = { spacing: 8 };
    const block = { type: "column", data };
    expect(dataOf(block)?.data).toBe(data);
    data.spacing = "wide";
    expect(dataOf(block)?.data).toBe(data);
    expect(dataOf({ type: "column", data: { ...data } })?.data).toEqual({});

    const invalid = { spacing: "wide" };
    const first = dataOf({ type: "column", data: invalid })?.data;
    expect(dataOf({ type: "column", data: invalid })?.data).toBe(first);
  });
});

describe("dataOf for avatar and avatar_group (odd/tasks/avatar-block.md S15)", () => {
  it("keeps the data of an avatar with a key of the wrong type: the key counts as absent, the block does not empty", () => {
    const data = { control_size: 40, is_verified: "true", initials: "OR" };
    expect(dataOf({ type: "avatar", data })?.data).toBe(data);
  });

  it("keeps the data of an avatar_group with a key of the wrong type", () => {
    const data = { max_avatars: "3", children: [] };
    expect(dataOf({ type: "avatar_group", data })?.data).toBe(data);
  });
});

describe("rootBlockProblem for avatar and avatar_group (S15)", () => {
  it("does not refuse an avatar or an avatar_group as a screen's root for a key of the wrong type or outside its enumeration", () => {
    expect(rootBlockProblem({ type: "avatar", data: { control_size: 40, shape: "capsule", initials: null } })).toBeUndefined();
    expect(rootBlockProblem({ type: "avatar_group", data: { control_size: "lg", max_avatars: "3", children: "x" } })).toBeUndefined();
  });

  it("still refuses another block for the same", () => {
    expect(rootBlockProblem({ type: "column", data: { spacing: "wide" } })).toMatch(/spacing/);
  });
});

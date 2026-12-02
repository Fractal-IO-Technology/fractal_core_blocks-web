import { describe, expect, it } from "vitest";
import { blockIdOf, formatBlockPath, slotBlock } from "../../src/screen/block-path.ts";

const text = { type: "text", data: { text: "Hi" } };

describe("slotBlock", () => {
  const row = { type: "row", data: { children: [text, "nope", { type: "text", data: [] }], child: text, other: [text] } };

  it("finds the block a single slot holds", () => {
    expect(slotBlock(row, { key: "child" })).toBe(text);
  });

  it("finds the block at a list slot's index", () => {
    expect(slotBlock(row, { key: "children", index: 0 })).toBe(text);
  });

  it("finds nothing where the value is not a block", () => {
    expect(slotBlock(row, { key: "children", index: 1 })).toBeUndefined();
    expect(slotBlock(row, { key: "children", index: 2 })).toBeUndefined();
    expect(slotBlock(row, { key: "children", index: 9 })).toBeUndefined();
    expect(slotBlock(row, { key: "missing" })).toBeUndefined();
  });

  it("never reads a list as a single slot, nor indexes a single slot", () => {
    expect(slotBlock(row, { key: "other" })).toBeUndefined();
    expect(slotBlock(row, { key: "child", index: 0 })).toBeUndefined();
  });

  it("finds nothing in a block without data", () => {
    expect(slotBlock({ type: "row" }, { key: "child" })).toBeUndefined();
    expect(slotBlock(null, { key: "child" })).toBeUndefined();
  });
});

describe("formatBlockPath", () => {
  it("names the root `root` and dots the segments below it", () => {
    expect(formatBlockPath([])).toBe("root");
    expect(formatBlockPath([{ key: "children", index: 2 }, { key: "child" }])).toBe("children.2.child");
  });
});

describe("blockIdOf", () => {
  it("is the block's string data.id", () => {
    expect(blockIdOf({ type: "text", data: { id: "title" } })).toBe("title");
    expect(blockIdOf({ type: "text", data: { id: 4 } })).toBeUndefined();
    expect(blockIdOf({ type: "text" })).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { blockAt, blocksOf, formatBlockPath, withBlockData } from "../../src/application/index.ts";

const name = { type: "text_field", data: { id: "name", text: "" } };
const agree = { type: "check_box", data: { id: "agree" } };
const card = { type: "card", data: { child: agree } };
const root = { type: "column", data: { spacing: 8, children: [name, card, "not a block"] } };

describe("block tree", () => {
  it("formats a path as the dotted key the React frames use", () => {
    expect(formatBlockPath([])).toBe("root");
    expect(formatBlockPath([{ key: "children", index: 1 }, { key: "child" }])).toBe("children.1.child");
  });

  it("finds the block at a path, and nothing where the path leads to no block", () => {
    expect(blockAt(root, [])).toBe(root);
    expect(blockAt(root, [{ key: "children", index: 1 }, { key: "child" }])).toBe(agree);
    expect(blockAt(root, [{ key: "children", index: 2 }])).toBeUndefined();
    expect(blockAt(root, [{ key: "children" }])).toBeUndefined();
  });

  it("lists every block depth first, root first, with its path, type and data", () => {
    expect(blocksOf(root).map(({ path, type }) => [formatBlockPath(path), type])).toStrictEqual([
      ["root", "column"],
      ["children.0", "text_field"],
      ["children.1", "card"],
      ["children.1.child", "check_box"],
    ]);
  });

  it("merges a data patch into the block at a path without changing the tree it came from", () => {
    const patched = withBlockData(root, [{ key: "children", index: 1 }, { key: "child" }], { is_checked: true });

    expect(blockAt(patched, [{ key: "children", index: 1 }, { key: "child" }])).toStrictEqual({ type: "check_box", data: { id: "agree", is_checked: true } });
    expect(blockAt(patched, [{ key: "children", index: 0 }])).toBe(name);
    expect(agree.data).toStrictEqual({ id: "agree" });
    expect(root.data.children[1]).toBe(card);
  });

  it("returns the tree unchanged when the path leads to no block", () => {
    expect(withBlockData(root, [{ key: "children", index: 2 }], { text: "x" })).toBe(root);
  });
});

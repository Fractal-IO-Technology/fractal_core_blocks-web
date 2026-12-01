import { describe, expect, it } from "vitest";
import type { BoxPart, TextPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

describe("text", () => {
  const run = (part: BoxPart) => only(part) as TextPart;

  it("draws its text at 14 points in black, or `No text` without one", () => {
    expect(run(render("text", { text: "Hi" })).runs).toEqual([{ text: "Hi" }]);
    expect(run(render("text", { text: "Hi" })).style).toMatchObject({ fontSize: 14, color: "#000000", textAlign: "start" });
    expect(run(render("text")).runs).toEqual([{ text: "No text" }]);
  });

  it("truncates one line with an ellipsis", () => {
    expect(run(render("text", { text: "a", config: { max_lines: 1, overflow: "ellipsis" } })).style).toMatchObject({ whiteSpace: "pre", textOverflow: "ellipsis" });
  });

  it("keeps an exact size past what its parent offers", () => {
    const part = render("text", { text: "a", size: { width: 120, height: 40 } });
    expect(part.style).toMatchObject({ width: 120, height: 40 });
    expect(part.style.maxWidth).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import type { BoxPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

describe("divider", () => {
  it("draws a 1 point line centered in a 16 point box that fills the width", () => {
    const part = render("divider");
    expect(part.style).toMatchObject({ width: "100%", height: 16, flexDirection: "column", justifyContent: "center" });
    expect((only(part) as BoxPart).style).toMatchObject({ height: 1, flexShrink: 0 });
  });

  it("turns vertical with is_vertical, indenting along the line", () => {
    const part = render("divider", { is_vertical: true, indent: 3, end_indent: 5 }, { axis: "h" });
    expect(part.style).toMatchObject({ width: 16, flexDirection: "row" });
    expect((only(part) as BoxPart).style).toMatchObject({ width: 1, marginBlockStart: 3, marginBlockEnd: 5 });
  });
});

import { describe, expect, it } from "vitest";
import { render } from "./render.ts";

describe("spacer", () => {
  it("takes its flex share in a row", () => {
    expect(render("spacer", { flex: 3 }, { axis: "h", flexChild: true }).style.flex).toBe("3 1 0px");
  });

  it("is an empty box outside a row / column, and never draws a child", () => {
    const part = render("spacer", { child: { type: "text", data: { text: "x" } } });
    expect(part.children).toEqual([]);
    expect(part.style.flex).toBe("0 1 auto");
  });
});

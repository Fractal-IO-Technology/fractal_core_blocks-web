import { describe, expect, it } from "vitest";
import { only, render } from "./render.ts";

const child = { type: "text", data: { text: "a" } };

describe("expanded and flexible", () => {
  it("take their flex share of a bounded row / column", () => {
    expect(render("expanded", { flex: 2, child }, { axis: "h", flexChild: true }).style.flex).toBe("2 1 0px");
    expect(render("flexible", { child }, { axis: "v", flexChild: true }).style.flex).toBe("1 1 0px");
  });

  it("force the child to the share when tight: `expanded` always, `flexible` with `fit: tight`", () => {
    expect(only(render("expanded", { child }, { axis: "h", flexChild: true }))).toMatchObject({ kind: "slot", key: "child", context: { tightW: true } });
    expect(only(render("flexible", { fit: "tight", child }, { axis: "h", flexChild: true }))).toMatchObject({ context: { tightW: true } });
    expect(only(render("flexible", { fit: "loose", child }, { axis: "h", flexChild: true }))).toEqual({ kind: "slot", key: "child", context: { axis: "h" } });
  });

  it("pack a loose `flexible` to its child within its share, and fill the share when `expanded`", () => {
    const share = "calc((100% - 40px) * 2 / 3)";
    expect(render("flexible", { child }, { axis: "h", flexChild: true, flexShare: share }).style).toMatchObject({ flex: "0 1 auto", maxWidth: share });
    expect(render("expanded", { child }, { axis: "h", flexChild: true, flexShare: share }).style.flex).toBe(`0 0 ${share}`);
  });

  it("are transparent outside a row / column, and empty without a child", () => {
    expect(only(render("expanded", { flex: 3, child }))).toEqual({ kind: "slot", key: "child", context: { axis: "v" } });
    expect(render("flexible", {}).children).toEqual([]);
    expect(render("expanded", {}, { axis: "h", flexChild: true }).children).toEqual([]);
  });
});

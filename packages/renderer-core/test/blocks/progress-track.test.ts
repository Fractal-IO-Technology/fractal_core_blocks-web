import { describe, expect, it } from "vitest";
import type { BoxPart, SlotPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

const label = { type: "text", data: { text: "Label" } };
const track = (data: Record<string, unknown> = {}) => render("stat_progress_track", data);
/** The progress bar element: the frame's first child. */
const bar = (data: Record<string, unknown> = {}): BoxPart => track(data).children[0] as BoxPart;
/** The bar's segments in paint order. */
const segments = (data: Record<string, unknown> = {}): BoxPart[] => bar(data).children as BoxPart[];

describe("stat_progress_track", () => {
  it("fills a bounded width, 4 tall by default or size.height, and is 0 wide on an unbounded one", () => {
    expect(track().style).toMatchObject({ flex: "0 0 auto", width: "100%", height: 4, maxHeight: "100%", position: "relative", boxSizing: "border-box" });
    expect(track({ size: { width: 100, height: 12 } }).style).toMatchObject({ width: "100%", height: 12 });
    expect(track({ size: { height: -4 } }).style.height).toBe(0);
    expect(render("stat_progress_track", {}, { axis: "v", hugW: true }).style.width).toBe(0);
  });

  it("is a progress bar from 0 to 100, its value the clamped fraction, its text semantics_value", () => {
    expect(bar({ fill_fraction: 0.42 })).toMatchObject({ role: "progressbar", ariaValue: { min: 0, max: 100, now: 42, text: "42" } });
    expect(bar({ fill_fraction: 1.7 }).ariaValue?.now).toBe(100);
    expect(bar({ fill_fraction: -0.3 }).ariaValue?.now).toBe(0);
    expect(bar({ fill_fraction: 0.42, semantics_value: "almost half", semantics_label: "Upload" })).toMatchObject({ ariaValue: { text: "almost half" }, ariaLabel: "Upload" });
    expect(bar().ariaLabel).toBeUndefined();
  });

  it("draws the full track then, above 0, the fill as wide as the fraction, unrounded in the 2023 look", () => {
    expect(segments()).toHaveLength(1);
    const [trackSegment, fill] = segments({ fill_fraction: 0.333333 });
    expect(trackSegment?.style).toMatchObject({ insetInlineStart: 0, insetInlineEnd: 0, backgroundColor: "rgb(232, 222, 248)", borderStartStartRadius: 0 });
    expect(fill?.style).toMatchObject({ insetInlineStart: 0, width: "33.3%", backgroundColor: "rgb(103, 80, 164)" });
    const painted = segments({ fill_fraction: 0.5, fill_color: { color: "#00FF00" }, background_color: { color: "#0000FF" }, corner_radius: 4 });
    expect(painted.map((segment) => segment.style.backgroundColor)).toEqual(["rgb(0, 0, 255)", "rgb(0, 255, 0)"]);
    expect(painted[0]?.style.borderStartStartRadius).toBe(4);
  });

  it("with year_2023 false rounds by 2, gaps the track after the fill and draws the stop dot", () => {
    const [trackSegment, dot, fill] = segments({ fill_fraction: 0.5, year_2023: false });
    expect(trackSegment?.style).toMatchObject({ insetInlineStart: "calc(50% + 4px)", borderStartStartRadius: 2 });
    expect(only(dot as BoxPart)).toMatchObject({ style: { width: "min(4px, 100%)", height: "min(4px, 100%)", borderRadius: "50%" } });
    expect(fill?.style.width).toBe("50%");
    expect(segments({ fill_fraction: 0.005, year_2023: false, track_gap: 10 })[0]?.style.insetInlineStart).toBe("calc(0.5% + 5px)");
    expect(segments({ fill_fraction: 1, year_2023: false })).toHaveLength(2);
    expect(segments({ fill_fraction: 0.5, year_2023: false, stop_indicator_radius: 0 })).toHaveLength(2);
  });

  it("lays a label over the bar: centered at 0, else in a line box as wide as the fill", () => {
    expect(track().children).toHaveLength(1);
    const centered = track({ child: label }).children[1] as BoxPart;
    expect(centered.style).toMatchObject({ position: "absolute", inset: 0, justifyContent: "safe center" });
    expect(only(centered)).toMatchObject({ kind: "slot", key: "child", context: { axis: "v", hugW: true, hugH: true } });
    const line = only(track({ fill_fraction: 0.5, child: label }).children[1] as BoxPart) as BoxPart;
    expect(line.style).toMatchObject({ width: "50%", lineHeight: 0, textIndent: "100% hanging" });
    const [spacer, holder] = line.children as [BoxPart, BoxPart];
    expect(spacer.style).toMatchObject({ width: 0, height: 0 });
    expect(holder.style).toMatchObject({ marginInlineStart: "min(8px, 100% * 1000)", marginInlineEnd: 8 });
    expect((only(holder) as SlotPart).key).toBe("child");
  });
});

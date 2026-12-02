import { describe, expect, it } from "vitest";
import type { BoxPart, RenderContext, SlotPart } from "../../src/index.ts";
import { only, render } from "./render.ts";

const tile = { type: "text", data: { text: "Hi" } };
const grid = (data: Record<string, unknown> = {}, context?: RenderContext) => render("grid", { children: [tile, tile], ...data }, context);
/** The CSS grid inside the viewport. */
const gridOf = (viewport: BoxPart): BoxPart => only(viewport) as BoxPart;
/** The first tile box. */
const tileOf = (viewport: BoxPart): BoxPart => gridOf(viewport).children[0] as BoxPart;
const tileContext = (viewport: BoxPart): RenderContext => (only(tileOf(viewport)) as SlotPart).context;

describe("grid", () => {
  it("fills its parent and scrolls vertically: a viewport holding a grid of square tiles, one column by default", () => {
    const viewport = grid();
    expect(viewport.style).toEqual({
      flex: "1 1 0px",
      width: "100%",
      maxHeight: "100%",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      justifyContent: "flex-start",
      overflowX: "hidden",
      overflowY: "auto",
      scrollbarWidth: "none",
      paddingTop: 0,
      paddingBottom: 0,
      paddingInlineStart: 0,
      paddingInlineEnd: 0,
    });
    expect(gridOf(viewport).style).toEqual({
      display: "grid",
      gridTemplateColumns: "repeat(1, minmax(0, 1fr))",
      columnGap: 0,
      rowGap: 0,
      flex: "0 0 auto",
      alignSelf: "stretch",
    });
    expect(gridOf(viewport).children).toHaveLength(2);
    expect(tileOf(viewport).style).toEqual({ display: "flex", flexDirection: "column", minWidth: 0, aspectRatio: "1 / 1", minHeight: 0 });
    expect(tileContext(viewport)).toEqual({ axis: "v", tightW: true, tightH: true });
  });

  it("makes `columns` equal tracks, less than 1 counting as 1", () => {
    expect(gridOf(grid({ columns: 3 })).style.gridTemplateColumns).toBe("repeat(3, minmax(0, 1fr))");
    expect(gridOf(grid({ columns: 0 })).style.gridTemplateColumns).toBe("repeat(1, minmax(0, 1fr))");
    expect(gridOf(grid({ columns: -2 })).style.gridTemplateColumns).toBe("repeat(1, minmax(0, 1fr))");
  });

  it("lets the browser count the tracks for max_cross_axis_extent, columns winning when both are set", () => {
    expect(gridOf(grid({ max_cross_axis_extent: 100, cross_axis_spacing: 4 })).style.gridTemplateColumns).toBe(
      "repeat(auto-fill, minmax(max(0px, calc((100% + 4px) / max(1, round(up, 100% / 104px, 1)) - 4px - 0.01px)), 1fr))",
    );
    expect(gridOf(grid({ max_cross_axis_extent: 100, columns: 2 })).style.gridTemplateColumns).toBe("repeat(2, minmax(0, 1fr))");
  });

  it("sizes every track to the largest child on an unbounded cross axis, where the extent mode makes one track", () => {
    const viewport = grid({ max_cross_axis_extent: 100 }, { axis: "v", hugW: true });
    expect(gridOf(viewport).style.gridTemplateColumns).toBe("repeat(1, 1fr)");
    expect(tileContext(viewport)).toEqual({ axis: "v", tightH: true });
    expect(gridOf(grid({ columns: 3 }, { axis: "v", hugW: true })).style.gridTemplateColumns).toBe("repeat(3, 1fr)");
  });

  it("spaces the tracks, a negative spacing counting as 0", () => {
    expect(gridOf(grid({ main_axis_spacing: 10, cross_axis_spacing: 6 })).style).toMatchObject({ columnGap: 6, rowGap: 10 });
    expect(gridOf(grid({ main_axis_spacing: -3, cross_axis_spacing: -4 })).style).toMatchObject({ columnGap: 0, rowGap: 0 });
  });

  it("makes a tile main_axis_extent long, else its cross length over child_aspect_ratio (a ratio of 0 or less counting as 1)", () => {
    expect(tileOf(grid({ main_axis_extent: 44 })).style).toMatchObject({ height: 44, minHeight: 0 });
    expect(tileOf(grid({ child_aspect_ratio: 1.5 })).style.aspectRatio).toBe("1.5 / 1");
    expect(tileOf(grid({ child_aspect_ratio: 0 })).style.aspectRatio).toBe("1 / 1");
  });

  it("fills the cross axis first in a horizontal grid, the tiles as tall as their row", () => {
    const viewport = grid({ is_vertical: false, columns: 2, child_aspect_ratio: 2 });
    expect(viewport.style).toMatchObject({ flexDirection: "row", overflowX: "auto", overflowY: "hidden" });
    expect(gridOf(viewport).style).toMatchObject({ gridAutoFlow: "column", gridTemplateRows: "repeat(2, minmax(0, 1fr))" });
    expect(tileOf(viewport).style).toMatchObject({ height: "100%", aspectRatio: "1 / 2" });
    expect(tileOf(grid({ is_vertical: false }, { axis: "v", hugH: true })).style).toEqual({ display: "flex", flexDirection: "column", minWidth: 0, aspectRatio: "1 / 1" });
  });

  it("flips the grid along the main axis when reversed, each tile flipped back", () => {
    const viewport = grid({ reverse: true });
    expect(viewport.style.flexDirection).toBe("column-reverse");
    expect(gridOf(viewport).style.transform).toBe("scaleY(-1)");
    expect(tileOf(viewport).style.transform).toBe("scaleY(-1)");
    expect(gridOf(grid({ reverse: true, is_vertical: false })).style.transform).toBe("scaleX(-1)");
  });

  it("hugs its tiles with shrink_wrap, and does not scroll on an unbounded main axis", () => {
    expect(grid({ shrink_wrap: true }).style).toMatchObject({ flex: "0 1 auto", width: "100%", maxHeight: "100%" });
    const unbounded = grid({}, { axis: "v", hugH: true });
    expect(unbounded.style.overflowY).toBe("hidden");
    expect(unbounded.style.maxHeight).toBeUndefined();
  });

  it("follows the scroll keys of single_child_scroll and pads its viewport", () => {
    expect(grid({ physics: "clamping" }).style.overscrollBehaviorY).toBe("none");
    expect(grid({ clip_behavior: "none" }).style).toMatchObject({ overflowX: "visible", overflowY: "visible" });
    expect(grid({ keyboard_dismiss_behavior: "on_drag" }).keyboardDismiss).toBe("on_drag");
    expect(grid({ padding: [{ anchor: "all", constant: 10 }] }).style).toMatchObject({ paddingTop: 10, paddingInlineEnd: 10 });
  });
});

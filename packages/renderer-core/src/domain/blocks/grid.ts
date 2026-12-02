import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { children, gridFill } from "../layout/fill.ts";
import { atLeastZero } from "../layout/metrics.ts";
import { box, slot } from "../layout/parts.ts";
import { scrollDirection, scrollViewportCss, scrollsOwnAxis, viewportPaddingCss, viewportPlacement, withKeyboardDismiss } from "../layout/scroll-viewport.ts";
import type { RenderContext, Style } from "../render-tree.ts";
import { num } from "../values.ts";

/**
 * The cross-axis tracks of a grid (Flutter `SliverGridDelegate`). With `columns` (`crossAxisCount`,
 * absent = 1) n equal tracks share the usable extent; with `max_cross_axis_extent` (M) the count is
 * max(1, ceil(W / (M + s))) for the grid's content extent W and `cross_axis_spacing` s, which the
 * browser computes: each track is at least (W + s) / n − s minus 0.01 px, so `auto-fill` makes exactly
 * n of them, then `1fr` widens them to exactly (W − s·(n − 1)) / n. On an unbounded cross axis every
 * track is the largest child (`1fr` in an indefinite length; Flutter throws), and the extent mode makes
 * one track, as iOS and Android do (W is infinite).
 */
function gridTracks(data: Data, crossBounded: boolean, spacing: number): string {
  const columns = num(data.columns);
  const max = num(data.max_cross_axis_extent);
  const byExtent = columns === undefined && max !== undefined && max > 0;
  const n = columns === undefined || columns < 1 ? 1 : Math.floor(columns);
  if (!crossBounded) return `repeat(${byExtent ? 1 : n}, 1fr)`;
  if (!byExtent) return `repeat(${n}, minmax(0, 1fr))`;
  const track = `calc((100% + ${spacing}px) / max(1, round(up, 100% / ${max + spacing}px, 1)) - ${spacing}px - 0.01px)`;
  return `repeat(auto-fill, minmax(max(0px, ${track}), 1fr))`;
}

/**
 * A tile's main-axis length: `main_axis_extent`, else its cross length over `child_aspect_ratio`
 * (CSS `aspect-ratio`). A horizontal tile takes its row's height; on an unbounded height the row is
 * as tall as the largest child, so the tile keeps its content-based minimum height there instead.
 */
function tileMainCss(vertical: boolean, extent: number | undefined, ratio: number, crossBounded: boolean): Style {
  if (vertical) return extent !== undefined ? { height: extent, minHeight: 0 } : { aspectRatio: `${ratio} / 1`, minHeight: 0 };
  if (extent !== undefined) return { width: extent, minHeight: 0 };
  return crossBounded ? { height: "100%", aspectRatio: `1 / ${ratio}`, minHeight: 0 } : { aspectRatio: `1 / ${ratio}` };
}

/**
 * The context of a tile's child: tight on both axes, so it fills its tile. An unbounded cross axis
 * leaves the child its own cross length, so the largest child sizes the tiles (it still stretches to
 * the tile when it has none); the main axis stays tight.
 */
function tileContext(vertical: boolean, crossBounded: boolean): RenderContext {
  if (crossBounded) return { axis: "v", tightW: true, tightH: true };
  return vertical ? { axis: "v", tightH: true } : { axis: "v", tightW: true, hugH: true };
}

/**
 * Contract 2.0 `grid`, following Flutter `GridView.count` / `GridView.extent`
 * (`SliverGridDelegateWithFixedCrossAxisCount` / `...MaxCrossAxisExtent`), ported from the Fractal
 * composer's render model (`renderGrid`). Three boxes: the viewport (the block's frame; it carries
 * `padding` and scrolls), the CSS grid inside it, and one tile per child.
 *
 * - Tiles: usable = cross − `padding` − `cross_axis_spacing`·(n − 1), tile cross = usable / n
 *   (`gridTracks`); tile main = `main_axis_extent` ?? tile cross / `child_aspect_ratio` (default 1,
 *   CSS `aspect-ratio`); `main_axis_spacing` / `cross_axis_spacing` default 0. Each child gets tight
 *   tile constraints (`tightW` / `tightH`): it fills its tile, it is not centered. On an unbounded
 *   cross axis (Flutter throws) the tile side is the largest child: the child keeps its own cross
 *   length there (web deviation: a smaller child with a length of its own sits at the tile's start
 *   instead of filling it) and only the main axis is tight. The cross axis fills first (CSS auto
 *   placement, `grid-auto-flow: column` when horizontal) and the last line may be partial. The
 *   tracks follow the layout direction, so RTL mirrors the cross axis.
 * - `reverse`: the viewport starts at the main-axis end (`column-reverse` / `row-reverse`, where the
 *   browser also starts the scroll position) and the grid is flipped along the main axis
 *   (`scaleY(-1)` / `scaleX(-1)`), each tile flipped back, so the first line sits at the end.
 * - Viewport: a bounded main axis is filled and scrolls, unless `shrink_wrap` (hugs the tiles, at most
 *   the parent); an unbounded main axis (a row / column child, inside a scroll) acts as shrink-wrap
 *   and does not scroll (Flutter throws). The cross axis fills a bounded extent. Not a flex child;
 *   inside `expanded` / `flexible` it takes the share. The scroll keys follow `single_child_scroll`
 *   (`scrollViewportCss`, the `keyboardDismiss` marker).
 *
 * `grid_size`, `alignment`, `spacing`, `distribution`, `events` and the other common keys are
 * deprecated and ignored. A parent sees its fill (`gridFill`) and that it scrolls along its own axis
 * only (its tiles are tight across).
 */
export const gridRenderer: BlockRenderer = {
  type: "grid",
  layout: {
    fill: gridFill,
    scrollsAlong: scrollsOwnAxis,
  },
  render(data, context, fill) {
    const vertical = data.is_vertical !== false;
    const reverse = data.reverse === true;
    const mainBounded = vertical ? context.hugH !== true : context.hugW !== true;
    const crossBounded = vertical ? context.hugW !== true : context.hugH !== true;
    const crossSpacing = atLeastZero(data.cross_axis_spacing) ?? 0;
    const mainSpacing = atLeastZero(data.main_axis_spacing) ?? 0;
    const aspect = num(data.child_aspect_ratio);
    const ratio = aspect !== undefined && aspect > 0 ? aspect : 1;
    const flip = reverse ? (vertical ? "scaleY(-1)" : "scaleX(-1)") : undefined;
    const tracks = gridTracks(data, crossBounded, crossSpacing);

    const tile: Style = {
      display: "flex",
      flexDirection: "column",
      minWidth: 0,
      ...tileMainCss(vertical, atLeastZero(data.main_axis_extent), ratio, crossBounded),
      ...(flip === undefined ? {} : { transform: flip }),
    };
    const tight = tileContext(vertical, crossBounded);
    const grid = box(
      {
        display: "grid",
        ...(vertical ? { gridTemplateColumns: tracks } : { gridAutoFlow: "column", gridTemplateRows: tracks }),
        columnGap: vertical ? crossSpacing : mainSpacing,
        rowGap: vertical ? mainSpacing : crossSpacing,
        flex: "0 0 auto",
        alignSelf: "stretch",
        ...(flip === undefined ? {} : { transform: flip }),
      },
      children(data).map((_, index) => box(tile, [slot("children", tight, index)])),
    );
    const part = box(
      {
        ...viewportPlacement(fill, context),
        boxSizing: "border-box",
        display: "flex",
        flexDirection: scrollDirection(vertical, reverse),
        justifyContent: "flex-start",
        ...scrollViewportCss(data, vertical, mainBounded),
        ...viewportPaddingCss(data),
      },
      [grid],
    );
    return withKeyboardDismiss(data, part);
  },
};

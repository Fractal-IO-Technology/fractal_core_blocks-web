import type { BlockData, BlockLayout, BlockRenderer, Layout } from "../block-renderer.ts";
import { CLIPS } from "../layout/elevation.ts";
import { children } from "../layout/fill.ts";
import { flexPlans } from "../layout/flex.ts";
import { atMostParent } from "../layout/placement.ts";
import { box, slot } from "../layout/parts.ts";
import { sizing, within } from "../layout/sizing.ts";
import type { Axis, BoxPart, Fill, RenderContext, Style } from "../render-tree.ts";
import { flexAlign } from "../style.ts";
import { num, str } from "../values.ts";

/**
 * `main_axis_alignment` as CSS `justify-content` (Flutter `MainAxisAlignment`). Flutter clamps a
 * negative free space to 0, so an overflowing stack always starts at its start: `safe` keeps `end`
 * and `center` there, and the space modes fall back to the start in CSS on their own.
 */
const MAIN_AXIS_ALIGNMENTS: Partial<Record<string, string>> = {
  start: "flex-start",
  end: "safe flex-end",
  center: "safe center",
  space_between: "space-between",
  space_around: "space-around",
  space_evenly: "space-evenly",
};

/**
 * The cross axis `alignment` (default `center`) as CSS `align-items`. `start` / `end` follow the
 * flipped cross axis; `stretch` holds only on a bounded cross axis (iOS stretches only to a size it
 * was proposed); `baseline` aligns a row on the first baseline and acts as `start` in a column.
 * `safe`: iOS places a child larger than the cross axis at the start instead of overflowing both
 * sides (lucy-header: a 62-tall text in a 50-tall row sits at the row's top).
 */
function crossAlignment(alignment: string | undefined, vertical: boolean, crossBounded: boolean, flipCross: boolean): string {
  const start = flexAlign(flipCross ? "end" : "start");
  const end = flexAlign(flipCross ? "start" : "end");
  switch (alignment) {
    case "stretch":
      return crossBounded ? "stretch" : start;
    case "baseline":
      return vertical ? start : "baseline";
    case "start":
      return start;
    case "end":
      return `safe ${end}`;
    default:
      return "safe center";
  }
}

/**
 * Contract 2.0 `row` / `column`, following Flutter `Flex` / `RenderFlex`, ported from the Fractal
 * composer's render model (`renderStack`):
 *
 * - Every non-flex child gets an unbounded main axis (`hugW` in a row, `hugH` in a column, so a row
 *   inside a column has an unbounded height) and a loose cross axis; it keeps its natural length and
 *   never shrinks (`rigid`), so an overflow runs past the end, painted unless `clip_behavior` clips.
 *   There is no greedy child: `expanded`, `flexible` and `spacer` split the free space (`flexPlans`).
 * - `main_axis_size` `max` (default) fills a bounded main axis and hugs an unbounded one, `min` hugs
 *   (the block's fill); `spacing` (default 0) is the gap; `main_axis_alignment` (default `start`)
 *   places the children in the free space (`MAIN_AXIS_ALIGNMENTS`).
 * - The stack is at most its parent on a bounded cross axis (`max-width` / `max-height: 100%`), as
 *   Flutter constrains its size: an oversized child overflows instead of widening the stack.
 * - `alignment` places the children across the axis (`crossAlignment`); `stretch` on a bounded cross
 *   axis also forces every child to the cross extent (`tightW` / `tightH`), and `baseline` in a row
 *   puts a child with no text baseline at the top, out of the alignment (`noBaseline`). Web
 *   deviation: `text_baseline: ideographic` aligns on the alphabetic baseline too.
 * - `text_direction` (a row's order and a column's cross start / end) and `vertical_direction` (a
 *   column's order and a row's cross start / end) reverse the CSS axis instead of setting CSS
 *   `direction`, so the children keep their own direction. Absent = ltr / down.
 *
 * Web deviation: a negative `spacing` (children overlapping) renders as 0, CSS `gap` cannot be
 * negative. `distribution` and the common keys are deprecated and ignored.
 */
function renderStack(data: BlockData, context: RenderContext, placement: Style, vertical: boolean, layout: Layout): BoxPart {
  const axis: Axis = vertical ? "v" : "h";
  const blocks = children(data);
  const spacing = num(data.spacing) ?? 0;
  const mainBounded = vertical ? context.hugH !== true : context.hugW !== true;
  const crossBounded = vertical ? context.hugW !== true : context.hugH !== true;
  const plans = mainBounded ? flexPlans(blocks, axis, spacing, layout) : undefined;
  const reverseMain = vertical ? data.vertical_direction === "up" : data.text_direction === "rtl";
  const flipCross = vertical ? data.text_direction === "rtl" : data.vertical_direction === "up";
  const alignment = str(data.alignment);
  const crossTight: Omit<RenderContext, "axis"> = alignment === "stretch" && crossBounded ? (vertical ? { tightW: true } : { tightH: true }) : {};
  const unbounded: Omit<RenderContext, "axis"> = vertical ? { hugH: true } : { hugW: true };
  const onBaseline = alignment === "baseline" && !vertical;
  // Flutter constrains the stack's size to its constraints: on a bounded cross axis a hugging stack
  // is at most its parent, while CSS would grow it to its children's min-content (an oversized child
  // inside a `padding`, whose percentage `max-width` does not count there) and push it off-screen.
  const [crossSize, crossMax] = vertical ? (["width", "maxWidth"] as const) : (["height", "maxHeight"] as const);
  const crossCap: Style = crossBounded && placement[crossSize] === undefined ? { [crossMax]: atMostParent(placement[crossMax]) } : {};
  return box(
    {
      ...placement,
      ...crossCap,
      display: "flex",
      flexDirection: vertical ? (reverseMain ? "column-reverse" : "column") : reverseMain ? "row-reverse" : "row",
      alignItems: crossAlignment(alignment, vertical, crossBounded, flipCross),
      justifyContent: MAIN_AXIS_ALIGNMENTS[str(data.main_axis_alignment) ?? "start"] ?? "flex-start",
      gap: Math.max(0, spacing),
      ...(typeof data.clip_behavior === "string" && CLIPS.includes(data.clip_behavior) ? { overflow: "hidden" } : {}),
    },
    blocks.map((block, index) =>
      slot(
        "children",
        within(context, axis, {
          ...(layout.isFlex(block) ? { flexChild: true, ...crossTight, ...plans?.[index] } : { flexChild: true, ...unbounded, rigid: true, ...crossTight }),
          ...(onBaseline && layout.hasNoBaseline(block) ? { noBaseline: true } : {}),
        }),
        index,
      ),
    ),
  );
}

/**
 * Contract 2.0 `row` / `column` (Flutter `Flex`, `RenderFlex`): greedy along the main axis with
 * `main_axis_size: max` (the default; it fills a bounded main axis and hugs an unbounded one) or when
 * a flex child takes the free space; greedy across it with `alignment: stretch` or when a child is
 * (each child gets a loose cross axis, so a greedy one reaches the stack's maximum).
 */
function stackFill(data: BlockData, axis: Axis, layout: Layout): Fill {
  const blocks = children(data);
  const main = data.main_axis_size !== "min" || blocks.some((child) => layout.isFlex(child));
  const cross =
    data.alignment === "stretch" ||
    blocks.some((child) => {
      const fill = layout.fillOf(child, axis, true);
      return axis === "v" ? fill.w : fill.h;
    });
  return axis === "v" ? { w: cross, h: main } : { w: main, h: cross };
}

/**
 * What a row / column answers its parent, on its own `axis`: its fill (`stackFill`), and its
 * children's baseline (one with a baseline is enough), scroll and pin row (any child's). It sizes
 * itself from its children.
 */
function stackLayout(axis: Axis): BlockLayout {
  return {
    fill: (data, _axis, _flexChild, layout) => stackFill(data, axis, layout),
    hasNoBaseline: (data, layout) => children(data).every((child) => layout.hasNoBaseline(child)),
    scrollsAlong: (data, dim, layout) => children(data).some((child) => layout.scrollsAlong(child, dim)),
    holdsPinInput: (data, layout) => children(data).some((child) => layout.holdsPinInput(child)),
    hugsChild: true,
  };
}

/** Contract 2.0 `column`: a vertical `renderStack`. */
export const columnRenderer: BlockRenderer = {
  type: "column",
  layout: stackLayout("v"),
  render: (data, context, fill, layout) => renderStack(data, context, sizing(fill, context), true, layout),
};

/** Contract 2.0 `row`: a horizontal `renderStack`. */
export const rowRenderer: BlockRenderer = {
  type: "row",
  layout: stackLayout("h"),
  render: (data, context, fill, layout) => renderStack(data, context, sizing(fill, context), false, layout),
};

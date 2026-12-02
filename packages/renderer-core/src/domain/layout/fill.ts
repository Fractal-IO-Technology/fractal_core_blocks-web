import { dataOf } from "../block-data.ts";
import type { Data } from "../block-data.ts";
import type { Axis, Fill } from "../render-tree.ts";
import { isAlignment } from "../style.ts";
import { num, obj } from "../values.ts";

/**
 * Whether a block is greedy on each axis (`Fill`), ported from the Fractal composer's render model
 * (`layout.ts`). `fillOf` keeps its per-type `switch`: the legacy fallback each block strategy
 * takes its case out of when it moves here.
 */

export const NO_FILL: Fill = { w: false, h: false };
export const FULL_FILL: Fill = { w: true, h: true };

export function children(data: Data): unknown[] {
  return Array.isArray(data.children) ? data.children : [];
}

export function sizeOf(data: Data): { width?: number; height?: number } {
  const size = obj(data.size);
  return { width: num(size?.width), height: num(size?.height) };
}

/** A container's bounds on one axis (Flutter `BoxConstraints`); `exact` when the axis is tight. */
export interface AxisBounds {
  readonly exact?: number;
  readonly min: number;
  readonly max: number;
}

/**
 * Flutter `Container` sizing on one axis: `constraints` bound the box and a
 * `size` value tightens them (an exact size, clamped into the bounds, Flutter
 * `BoxConstraints.tighten`). Equal bounds are tight too.
 */
export function axisBounds(size: number | undefined, min: unknown, max: unknown): AxisBounds {
  const lo = Math.max(0, num(min) ?? 0);
  const hi = Math.max(lo, num(max) ?? Infinity);
  if (size !== undefined) return { exact: Math.min(hi, Math.max(lo, size)), min: lo, max: hi };
  return lo === hi ? { exact: lo, min: lo, max: hi } : { min: lo, max: hi };
}

export function containerBounds(data: Data): { w: AxisBounds; h: AxisBounds } {
  const size = sizeOf(data);
  const constraints = obj(data.constraints);
  return {
    w: axisBounds(size.width, constraints?.min_width, constraints?.max_width),
    h: axisBounds(size.height, constraints?.min_height, constraints?.max_height),
  };
}

/**
 * Contract 2.0 `container` (Flutter `Container`): a tight axis never fills.
 * Otherwise a container without a child, or with `alignment_geometry`, fills
 * the axis (Flutter `BoxConstraints.expand()` / `Align`); one that only wraps
 * its child is as greedy as the child.
 */
export function containerFill(data: Data): Fill {
  const { w, h } = containerBounds(data);
  const greedy = data.child === undefined || isAlignment(data.alignment_geometry) ? FULL_FILL : fillOf(data.child, "v");
  return { w: w.exact === undefined && greedy.w, h: h.exact === undefined && greedy.h };
}

/**
 * Contract 2.0 `card` (Flutter `Card`): the constraints pass through to the child, so the card is as
 * greedy as its child; without a child it is the smallest size (its margin). `alignment_geometry`
 * fills each bounded axis, as a `container` with an alignment (Flutter `Align`). A `size` axis is
 * tight and never fills. The card is not a flex child.
 */
export function cardFill(data: Data): Fill {
  if (data.child === undefined) return NO_FILL;
  const size = sizeOf(data);
  const greedy = isAlignment(data.alignment_geometry) ? FULL_FILL : fillOf(data.child, "v");
  return { w: size.width === undefined && greedy.w, h: size.height === undefined && greedy.h };
}

/** `flex` of an `expanded` / `flexible` / `spacer`: an integer of at least 1, else the default 1. */
export function flexOf(data: Data): number {
  const flex = num(data.flex);
  return flex !== undefined && Number.isInteger(flex) && flex >= 1 ? flex : 1;
}

/**
 * Contract 2.0 `expanded` / `flexible` (Flutter `Expanded` / `Flexible`): as a direct child of a
 * row / column it takes a share of the main axis, and is as greedy as its child on the cross axis
 * (loose: the block's frame is its child's). Anywhere else it is transparent: its child's fill.
 */
export function flexFill(data: Data, axis: Axis, flexChild: boolean): Fill {
  const child = data.child === undefined ? NO_FILL : fillOf(data.child, axis);
  if (!flexChild) return child;
  return axis === "v" ? { w: child.w, h: true } : { w: true, h: child.h };
}

/**
 * Contract 2.0 `single_child_scroll` (Flutter `SingleChildScrollView`): the viewport hugs its child,
 * so it is never greedy on its scroll axis (the child gets it unbounded) and is as greedy as its
 * child on the cross axis. As a direct child of a row / column it is not a flex child: the stack lays
 * it out unbounded along the stack's main axis (Flutter `RenderFlex`), so it is not greedy there.
 */
export function scrollFill(data: Data, axis: Axis, flexChild: boolean): Fill {
  if (data.child === undefined) return NO_FILL;
  const vertical = data.is_vertical !== false;
  const child = fillOf(data.child, vertical ? "v" : "h");
  const fill: Fill = vertical ? { w: child.w, h: false } : { w: false, h: child.h };
  if (!flexChild) return fill;
  return axis === "v" ? { w: fill.w, h: false } : { w: false, h: fill.h };
}

/**
 * Contract 2.0 `grid` (Flutter `GridView`): it fills its cross axis and, unless `shrink_wrap` is set,
 * its main axis too (a bounded one; on an unbounded one `sizing` ignores the fill, so it hugs its
 * tiles). It is not a flex child: a row / column lays it out unbounded along the stack's main axis.
 */
export function gridFill(data: Data): Fill {
  const main = data.shrink_wrap !== true;
  return data.is_vertical === false ? { w: main, h: true } : { w: true, h: main };
}

/** A flex child of a row / column: `expanded`, `flexible`, and `spacer` (Flutter `Expanded` with no child). */
export const isFlex = (block: unknown): boolean => {
  const type = dataOf(block)?.type;
  return type === "expanded" || type === "flexible" || type === "spacer";
};

/** Greedy on the main axis of a stack laid out on `axis`, as a direct child of it. */
export function mainFill(block: unknown, axis: Axis): boolean {
  const fill = fillOf(block, axis, true);
  return axis === "v" ? fill.h : fill.w;
}

/** Whether the child of a `flexible` fills the (bounded) share it is offered on the main axis. */
export const fillsShare = mainFill;

/**
 * Contract 2.0 `row` / `column` (Flutter `Flex`, `RenderFlex`): greedy along the main axis with
 * `main_axis_size: max` (the default; it fills a bounded main axis and hugs an unbounded one) or when
 * a flex child takes the free space; greedy across it with `alignment: stretch` or when a child is
 * (each child gets a loose cross axis, so a greedy one reaches the stack's maximum).
 */
export function stackFill(data: Data, axis: Axis): Fill {
  const blocks = children(data);
  const main = data.main_axis_size !== "min" || blocks.some(isFlex);
  const cross =
    data.alignment === "stretch" ||
    blocks.some((child) => {
      const fill = fillOf(child, axis, true);
      return axis === "v" ? fill.w : fill.h;
    });
  return axis === "v" ? { w: cross, h: main } : { w: main, h: cross };
}

/**
 * Contract 2.0 `text` (Flutter `Text`): never greedy, it hugs its lines. The `alignment_geometry`
 * extension fills each bounded axis (the glyphs are placed there, as a `container` with an
 * alignment); a `size` axis is exact and never fills.
 */
export function textFill(data: Data): Fill {
  if (!isAlignment(data.alignment_geometry)) return NO_FILL;
  const size = sizeOf(data);
  return { w: size.width === undefined, h: size.height === undefined };
}

/**
 * Whether a block is greedy on each axis when laid out in `axis`. Unknown
 * types render nothing, so they never fill. `flexChild`: the block is a
 * direct child of a row / column (only `expanded`, `flexible` and `spacer` read it).
 */
export function fillOf(block: unknown, axis: Axis, flexChild = false): Fill {
  const node = dataOf(block);
  if (node === undefined) return NO_FILL;
  const { type, data } = node;
  const size = sizeOf(data);
  switch (type) {
    case "column":
      return stackFill(data, "v");
    case "row":
      return stackFill(data, "h");
    case "container":
      return containerFill(data);
    case "padding":
      return data.child === undefined ? NO_FILL : fillOf(data.child, axis);
    case "card":
      return cardFill(data);
    case "expanded":
    case "flexible":
      return flexFill(data, axis, flexChild);
    case "single_child_scroll":
      return scrollFill(data, axis, flexChild);
    case "list":
      // Flutter `ListView`: a scroll view like `grid` (S30).
      return gridFill(data);
    case "list_row":
      // Flutter `ListTile`: fills a bounded width (0 wide on an unbounded one), hugs its height (S32).
      return { w: true, h: false };
    case "spacer":
      // Flutter `Spacer` = `Expanded(flex, child: SizedBox.shrink())`: an expanded with no child.
      return flexFill({}, axis, flexChild);
    case "text":
      return textFill(data);
    case "text_button":
      // Flutter `ButtonStyleButton`: hugs its content (`Align` with width / height factor 1).
      return NO_FILL;
    case "image":
      // Flutter `RenderImage`: never greedy (its size comes from `size`, the picture, or the smallest).
      return NO_FILL;
    case "search":
      return { w: size.width === undefined, h: false };
    case "divider":
      // Flutter `Divider` / `VerticalDivider`: the line fills a bounded extent along it; on an unbounded
      // one (a direct row child, a column child when vertical, a scroll along it) it is only its indents
      // long. Across the line the box is exact.
      return data.is_vertical === true ? { w: false, h: true } : { w: true, h: false };
    case "grid":
      return gridFill(data);
    case "list_section":
    case "alert_banner":
    case "stat_progress_track":
      return { w: true, h: false };
    case "text_field":
      // Flutter `InputDecorator`: fills a bounded width; `expands` takes the max height too.
      return { w: true, h: obj(data.config)?.expands === true };
    default:
      // icon, icon_button, check_box, dropdown_menu, pin_input, bell_toggle hug their content.
      return NO_FILL;
  }
}

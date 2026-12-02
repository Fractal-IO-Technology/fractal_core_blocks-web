import type { Data } from "../block-data.ts";
import type { Layout } from "../block-renderer.ts";
import type { Axis, Fill } from "../render-tree.ts";
import { num, obj } from "../values.ts";

/**
 * Whether a block is greedy on each axis (`Fill`), ported from the Fractal composer's render model
 * (`layout.ts`): the helpers more than one block strategy shares. Each strategy answers its own fill
 * (`BlockLayout.fill`), asked through the registry's `Layout.fillOf`.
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
export function flexFill(data: Data, axis: Axis, flexChild: boolean, layout: Layout): Fill {
  const child = data.child === undefined ? NO_FILL : layout.fillOf(data.child, axis);
  if (!flexChild) return child;
  return axis === "v" ? { w: child.w, h: true } : { w: true, h: child.h };
}

/**
 * A scroll view of tiles or items, contract 2.0 `grid` (Flutter `GridView`) and `list` (Flutter
 * `ListView`, S30): it fills its cross axis and, unless `shrink_wrap` is set, its main axis too (a
 * bounded one; on an unbounded one `sizing` ignores the fill, so it hugs its tiles). It is not a flex
 * child: a row / column lays it out unbounded along the stack's main axis.
 */
export function gridFill(data: Data): Fill {
  const main = data.shrink_wrap !== true;
  return data.is_vertical === false ? { w: main, h: true } : { w: true, h: main };
}

import type { Data } from "../block-data.ts";
import { BlockRegistry } from "../block-renderer.ts";
import { box, slot } from "../layout/parts.ts";
import { renderBlock } from "../render-block.ts";
import type { BoxPart, ListStyle, RenderContext, RenderPart } from "../render-tree.ts";
import { cssColor } from "../style.ts";
import { dividerRenderer } from "./divider.ts";
import type { Ink } from "./material.ts";

/**
 * What `list` and `list_section` share (contract 2.0: Flutter `ListView`, S30–S31), ported from the
 * Fractal composer's render model (`layout.ts`, the list family): the `list_style` recipes, the item
 * context, the separators and the group box.
 */

/** One `list_style` of the shared recipe (S30 D8): background, group fill / inset / radius / gap, separator, header case. */
export interface ListRecipe {
  readonly background?: Ink;
  readonly fill?: Ink;
  readonly radius: number;
  readonly inset: number;
  readonly gap: number;
  readonly divider?: Data;
  readonly upper: boolean;
}

/** The grouped separator (D8): a `divider` of height 1, thickness 1, indent 16, `#3C3C43` at 29%. */
const GROUPED_DIVIDER: Data = { height: 1, thickness: 1, indent: 16, color: { color: "#3C3C43", alpha: 0.29 } };

export const LIST_RECIPES: Readonly<Record<ListStyle, ListRecipe>> = {
  plain: { radius: 0, inset: 0, gap: 0, upper: false },
  grouped: { background: { color: "#F2F2F7" }, fill: { color: "#FFFFFF" }, radius: 0, inset: 0, gap: 16, divider: GROUPED_DIVIDER, upper: true },
  inset_grouped: { background: { color: "#F2F2F7" }, fill: { color: "#FFFFFF" }, radius: 10, inset: 16, gap: 16, divider: GROUPED_DIVIDER, upper: true },
  sidebar: { radius: 0, inset: 8, gap: 8, upper: false },
};

/**
 * The separator between the rows of a group (D9): the list's `separator`, else the recipe's; none in
 * `plain` (its separators go between the list's direct children, a section counting as one).
 */
export function groupSeparator(style: ListStyle, separator: Data | undefined): Data | undefined {
  return style === "plain" ? undefined : (separator ?? LIST_RECIPES[style].divider);
}

/**
 * The context of a list / section item (S30): a tight cross axis (on an unbounded one, the largest
 * item's, D7) and an unbounded main axis, or tight at `extent` (`height_row`, D6); rigid, as each item
 * keeps its length and the viewport scrolls.
 */
export function listItemContext(vertical: boolean, crossBounded: boolean, extent?: number): RenderContext {
  const cross: Omit<RenderContext, "axis"> = crossBounded
    ? vertical
      ? { tightW: true }
      : { tightH: true }
    : vertical
      ? { hugW: true, stretchCross: true }
      : { hugH: true, stretchCross: true };
  const main: Omit<RenderContext, "axis"> = extent !== undefined ? (vertical ? { tightH: true } : { tightW: true }) : vertical ? { hugH: true } : { hugW: true };
  return { axis: vertical ? "v" : "h", ...cross, ...main, rigid: true };
}

/** The separators are contract `divider` blocks, drawn with the built-in divider whatever registry renders the list. */
const DIVIDERS = BlockRegistry.of(dividerRenderer);

/** A `divider` drawn between items (`separator` or the recipe's), across the list's cross axis. */
export function listDivider(divider: Data, vertical: boolean, crossBounded: boolean): RenderPart[] {
  const context: RenderContext = vertical
    ? { axis: "v", ...(crossBounded ? {} : { hugW: true, stretchCross: true }), rigid: true }
    : { axis: "h", hugW: true, ...(crossBounded ? {} : { hugH: true, stretchCross: true }), rigid: true };
  const part = renderBlock({ type: "divider", data: divider }, context, DIVIDERS);
  return part === null ? [] : [part];
}

/** One item slot, in an `extent` box along the main axis when `height_row` is set (D6). */
export function listItem(index: number, context: RenderContext, vertical: boolean, extent: number | undefined): RenderPart {
  const item = slot("children", context, index);
  if (extent === undefined) return item;
  return box({ flex: "0 0 auto", display: "flex", flexDirection: vertical ? "column" : "row", ...(vertical ? { height: extent } : { width: extent }) }, [item]);
}

/** How the items of a run are laid out: their context, the list's axis and bounds, `height_row` and the separator. */
export interface RunLayout {
  readonly context: RenderContext;
  readonly vertical: boolean;
  readonly crossBounded: boolean;
  readonly extent: number | undefined;
  readonly divider: Data | undefined;
}

/** The items `indexes` with the run's divider between adjacent ones. */
export function listRun(indexes: readonly number[], run: RunLayout): RenderPart[] {
  const { context, vertical, crossBounded, extent, divider } = run;
  return indexes.flatMap((index, position) => [
    ...(position > 0 && divider !== undefined ? listDivider(divider, vertical, crossBounded) : []),
    listItem(index, context, vertical, extent),
  ]);
}

/** A group's box (D8): inset on both sides, the recipe's fill rounded by its radius. */
export function listGroup(recipe: ListRecipe, parts: readonly RenderPart[]): BoxPart {
  const fill = cssColor(recipe.fill);
  return box(
    {
      flex: "0 0 auto",
      display: "flex",
      flexDirection: "column",
      ...(recipe.inset > 0 ? { marginInline: recipe.inset } : {}),
      ...(fill === undefined ? {} : { backgroundColor: fill }),
      ...(recipe.radius > 0 ? { borderRadius: recipe.radius, overflow: "hidden" } : {}),
    },
    parts,
  );
}

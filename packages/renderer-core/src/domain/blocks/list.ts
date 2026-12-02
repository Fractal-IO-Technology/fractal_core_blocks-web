import { dataOf } from "../block-data.ts";
import type { Data } from "../block-data.ts";
import type { BlockRenderer } from "../block-renderer.ts";
import { children, gridFill } from "../layout/fill.ts";
import { box } from "../layout/parts.ts";
import { scrollDirection, scrollViewportCss, scrollsOwnAxis, viewportPaddingCss, viewportPlacement, withKeyboardDismiss } from "../layout/scroll-viewport.ts";
import type { ListStyle, RenderContext, RenderPart } from "../render-tree.ts";
import { cssColor } from "../style.ts";
import { num, obj } from "../values.ts";
import { LIST_RECIPES, groupSeparator, listDivider, listGroup, listItem, listItemContext, listRun } from "./list-family.ts";
import type { RunLayout } from "./list-family.ts";

function listStyleOf(value: unknown): ListStyle {
  return value === "grouped" || value === "inset_grouped" || value === "sidebar" ? value : "plain";
}

/** What the items of one list are laid out with. */
interface ListLayout extends RunLayout {
  readonly style: ListStyle;
  /** The context of a `list_section` child: the item context plus the list's style and separator. */
  readonly sectionContext: RenderContext;
  /** The list's own `separator`. */
  readonly separator: Data | undefined;
}

/** `plain`: every direct child one after another, the separator between adjacent ones (a section counts as one). */
function plainItems(blocks: readonly unknown[], layout: ListLayout): RenderPart[] {
  const { vertical, crossBounded, extent, separator } = layout;
  return blocks.flatMap((block, index) => [
    ...(index > 0 && separator !== undefined ? listDivider(separator, vertical, crossBounded) : []),
    listItem(index, isSection(block) ? layout.sectionContext : layout.context, vertical, extent),
  ]);
}

/**
 * A grouped style: each `list_section` on its own, each run of other children in a group box with
 * the group separator between its rows.
 */
function groupedItems(blocks: readonly unknown[], layout: ListLayout): RenderPart[] {
  const recipe = LIST_RECIPES[layout.style];
  const parts: RenderPart[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length > 0) parts.push(listGroup(recipe, listRun(run, layout)));
    run = [];
  };
  blocks.forEach((block, index) => {
    if (!isSection(block)) {
      run.push(index);
      return;
    }
    flush();
    parts.push(listItem(index, layout.sectionContext, layout.vertical, layout.extent));
  });
  flush();
  return parts;
}

const isSection = (block: unknown): boolean => dataOf(block)?.type === "list_section";

/**
 * Contract 2.0 `list`, following Flutter `ListView` / `ListView.separated` (S30 with its verified
 * defaults, source corrections and D5–D10), ported from the Fractal composer's render model
 * (`renderList`). One box, the viewport (the block's frame; it carries `padding`, the recipe's
 * background and scrolls), holding the items one after another along the main axis with no gap.
 *
 * - Items: each child gets a tight cross axis (the viewport minus `padding`) and an unbounded main
 *   axis (`listItemContext`); `height_row` (Flutter `itemExtent`) forces each item to it, separators
 *   keep their own extent (D6, negative = 0). On an unbounded cross axis every item is stretched to
 *   the largest one (D7, `stretchCross`).
 * - Viewport: as `grid` (`gridFill`, `scrollViewportCss`, the `keyboardDismiss` marker): a bounded main
 *   axis is filled and scrolls unless `shrink_wrap` (hugs, at most the parent); an unbounded one acts
 *   as shrink-wrap and does not scroll. `padding` absent = 0 (D5); `reverse` starts at the main-axis end.
 * - `separator` (D9) and `list_style` (D8, `LIST_RECIPES`; a horizontal list is `plain`): in `plain`
 *   the separator goes between adjacent direct children; otherwise the children form groups (each
 *   `list_section`, and each run of other children), the recipe's gap apart, each run in a group box,
 *   with the separator (the list's, else the recipe's) between the rows of a group. A section gets
 *   the style and the separator through its context (`list`, `listSeparator`).
 *
 * `distribution`, `alignment`, `spacing`, `events` and the other common keys are ignored (D10).
 * A parent sees a `grid`'s fill and scroll: its own axis only (its items are tight across).
 */
export const listRenderer: BlockRenderer = {
  type: "list",
  layout: {
    fill: gridFill,
    scrollsAlong: scrollsOwnAxis,
  },
  render(data, context, fill) {
    const vertical = data.is_vertical !== false;
    const style = vertical ? listStyleOf(data.list_style) : "plain";
    const recipe = LIST_RECIPES[style];
    const mainBounded = vertical ? context.hugH !== true : context.hugW !== true;
    const crossBounded = vertical ? context.hugW !== true : context.hugH !== true;
    const extentValue = num(data.height_row);
    const extent = extentValue === undefined ? undefined : Math.max(0, extentValue);
    const separator = obj(data.separator);
    const itemContext = listItemContext(vertical, crossBounded, extent);
    const layout: ListLayout = {
      style,
      context: itemContext,
      sectionContext: { ...itemContext, list: style, ...(separator === undefined ? {} : { listSeparator: separator }) },
      vertical,
      crossBounded,
      extent,
      separator,
      divider: groupSeparator(style, separator),
    };
    const blocks = children(data);
    const items = style === "plain" ? plainItems(blocks, layout) : groupedItems(blocks, layout);

    const background = cssColor(recipe.background);
    const part = box(
      {
        ...viewportPlacement(fill, context),
        boxSizing: "border-box",
        display: "flex",
        flexDirection: scrollDirection(vertical, data.reverse === true),
        justifyContent: "flex-start",
        ...(recipe.gap > 0 ? { gap: recipe.gap } : {}),
        ...scrollViewportCss(data, vertical, mainBounded),
        ...viewportPaddingCss(data),
        ...(background === undefined ? {} : { backgroundColor: background }),
      },
      items,
    );
    return withKeyboardDismiss(data, part);
  },
};

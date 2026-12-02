import type { BlockRenderer } from "../block-renderer.ts";
import { children } from "../layout/fill.ts";
import { withinParent } from "../layout/parent.ts";
import { box, text } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { TextPart } from "../render-tree.ts";
import { cssColor, textStyleCss } from "../style.ts";
import { str } from "../values.ts";
import { LIST_RECIPES, groupSeparator, listGroup, listItemContext, listRun } from "./list-family.ts";
import type { ListRecipe } from "./list-family.ts";
import type { Ink } from "./material.ts";

/** The section header (D11): 13, w400, `#3C3C43` at 60%. */
const SECTION_HEADER_INK: Ink = { color: "#3C3C43", alpha: 0.6 };

/**
 * The header over a section's group: `title` in the header ink, padded start / end by 16 plus the
 * group inset and 6 at the bottom, uppercase when the recipe says so; none for an empty `title`.
 */
function sectionHeader(title: string, recipe: ListRecipe): TextPart[] {
  if (title === "") return [];
  const pad = 16 + recipe.inset;
  return [
    text(
      {
        ...textStyleCss({ font_size: 13, font_weight: "regular" }, { fontSize: 13 }),
        color: cssColor(SECTION_HEADER_INK),
        paddingInlineStart: pad,
        paddingInlineEnd: pad,
        paddingTop: 0,
        paddingBottom: 6,
        // D12: the header adds no width of its own; it wraps inside the widest child on an unbounded width.
        contain: "inline-size",
      },
      recipe.upper ? title.toUpperCase() : title,
    ),
  ];
}

/**
 * Contract 2.0 `list_section` (S31, no Flutter widget; D11–D13), ported from the Fractal composer's
 * render model (`renderListSection`): a column with an optional header over one group box holding
 * the children, each with a tight cross axis (stretched to the widest on an unbounded width) and an
 * unbounded height. The frame fills a bounded width (the group inset and fill sit inside it) and is
 * header + children tall. The header, the group's inset, fill and radius and the separators between
 * the rows come from the enclosing list's recipe (`context.list`, absent = `plain`, and
 * `context.listSeparator`): the header is `title` in 13 / w400 `#3C3C43` at 60%, padding start / end
 * 16 plus the inset, bottom 6, uppercase in `grouped` / `inset_grouped`; an absent or empty `title`
 * draws none. The common keys are ignored.
 */
export const listSectionRenderer: BlockRenderer = {
  type: "list_section",
  // Fills a bounded width, hugs its height.
  layout: { fill: () => ({ w: true, h: false }) },
  render(data, context) {
    const style = context.list ?? "plain";
    const recipe = LIST_RECIPES[style];
    const crossBounded = context.hugW !== true;
    const rows = listRun(
      children(data).map((_, index) => index),
      { context: listItemContext(true, crossBounded), vertical: true, crossBounded, extent: undefined, divider: groupSeparator(style, context.listSeparator) },
    );
    return box({ ...withinParent(sizing({ w: true, h: false }, context), context), boxSizing: "border-box", display: "flex", flexDirection: "column" }, [
      ...sectionHeader(str(data.title) ?? "", recipe),
      listGroup(recipe, rows),
    ]);
  },
};

import type { BlockRenderer } from "../block-renderer.ts";
import { atLeastZero } from "../layout/metrics.ts";
import { sizing } from "../layout/sizing.ts";
import type { Style } from "../render-tree.ts";
import { obj } from "../values.ts";
import { decoratedField, fieldFrame } from "./field.ts";

/**
 * Contract 2.0 `text_field`, following Flutter `TextField` / `InputDecorator` / `_RenderDecoration`
 * with the Material 3 defaults (S24, verified L70). The block's frame is a column: the decorated
 * container (border, fill, minimum height, prefix / suffix icon slots, the content), then the
 * subtext row (helper or error, counter); both are `decoratedField`.
 *
 * - Width: fills a bounded width; 0 wide on an unbounded one (`hugW`; Flutter throws, D1), at least
 *   `constraints.min_width`. `constraints` are the frame's min / max.
 * - Height: content padding (per variant and density: outline 12 / 20 / 12 / 12, dense 12 / 16 / 12
 *   / 8; filled underline 12 / 8 / 12 / 8, dense 12 / 4 / 12 / 4; underline 0 / 8 / 0 / 8, dense 0 /
 *   4 / 0 / 4, as start / top / end / bottom; `content_padding` replaces it) + the floating-label space
 *   (16 on a non-outline border with a label, 0 on outline) + lines × the line height (bodyLarge 24),
 *   `min_lines` (default `max_lines`) to `max_lines` (default 1). The container is at least 48 unless
 *   `is_dense` or `expands`; icon slots are at least 48 × 48 (icon 24, dense 18). `expands` takes the
 *   max height (the block is greedy on the height, see its `layout.fill`); with an unbounded height it falls
 *   back to one line (Flutter throws). Subtext: 4 below (`subtextGap`), bodySmall. Outline and filled
 *   fields inset the text 4 more at the start and end. Never a flex child.
 * - Paint (static, unfocused): the text in bodyLarge `#1D1B20`; hint, resting and floating label,
 *   helper, counter, prefix / suffix text and icons `#49454F`; the state's border (`enabled_border`,
 *   `error_border` with an `error_text`, `disabled_border`; absent = the `variant`): underline
 *   `#49454F` 1 at the bottom, outline `#79747E` 1 radius 4, error `#B3261E`, disabled underline
 *   `#1D1B20` 38%, outline 12%; `filled` paints `fill_color` (absent `#E6E0E9`, disabled `#1D1B20` 4%)
 *   with the top corners rounded 4 (underline) or radius 4 (outline). Error: border, label, error
 *   text and suffix icon `#B3261E`. Disabled: text, label, hint, helper and icons `#1D1B20` at 38%
 *   (no dim). `is_password` draws `obscuring_character` (default `•`) per character.
 *
 * Web deviations (declared): focus visuals are static (no cursor, no focused border or label color,
 * the hint shows only once a label floats with `floating_label_behavior: always`); an outline's
 * floating label is drawn over the border without cutting its gap. D4: the common keys other than
 * `id` / `events`, `decoration.focus_color` and `decoration.constraints.width` / `.height` are ignored.
 */
export const textFieldRenderer: BlockRenderer = {
  type: "text_field",
  // Flutter `InputDecorator`: fills a bounded width; `expands` takes the max height too.
  layout: { fill: (data) => ({ w: true, h: obj(data.config)?.expands === true }) },
  render(data, context, fill) {
    const parts = decoratedField(data, context);

    // The frame: fills a bounded width, 0 wide on an unbounded one (D1); `constraints` are min / max.
    const constraints = obj(obj(data.decoration)?.constraints);
    const placed: Style = sizing(fill, context);
    const minWidth = atLeastZero(constraints?.min_width);
    const maxWidth = atLeastZero(constraints?.max_width);
    const minHeight = atLeastZero(constraints?.min_height);
    const maxHeight = atLeastZero(constraints?.max_height);
    if (context.hugW === true) {
      Reflect.deleteProperty(placed, "alignSelf");
      placed.width = minWidth ?? 0;
      placed.overflow = "hidden";
    } else {
      if (minWidth !== undefined) placed.minWidth = minWidth;
      if (maxWidth !== undefined) placed.maxWidth = maxWidth;
    }
    if (minHeight !== undefined) placed.minHeight = minHeight;
    if (maxHeight !== undefined) placed.maxHeight = maxHeight;
    return fieldFrame(placed, parts);
  },
};

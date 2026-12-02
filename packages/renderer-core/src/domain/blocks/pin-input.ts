import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { box, text } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { BoxPart, RenderContext, Style } from "../render-tree.ts";
import { PRIMARY_COLOR, borderCss, cssColor, joinShadows, textStyleCss } from "../style.ts";
import { num, obj, str } from "../values.ts";
import { KEYBOARD_INPUT_MODES } from "./field.ts";

/**
 * `pin_input` (S6 parity only, S25): a row of `length` cells (default 4, at least 1) over one hidden
 * text field (`pinField`). Cells are `cell.width` × `cell.height` (48 × 48), `cell.spacing` apart (8,
 * negative = 0), radius 8, and never shrink; the glyph is `style` over the block defaults (17, the
 * primary color), its line (`style.height`, the deprecated `line_height`) as S19, centered in the cell.
 * The row keeps its natural width: inside a bounded parent narrower than it, the end margin
 * `min(0px, 100% - natural)` pulls back exactly the overflow, so the row sits at the parent's start
 * and runs past its end whatever the parent's alignment (the hugging ancestors are capped at their
 * parent, see `cappedAtParent` and its `layout.holdsPinInput`). The margin is 0 while the parent is still sized from its content
 * (`-1000 * 100%` is 0 there), so a parent wide enough still hugs the full row. On an unbounded width
 * (a row's main axis) there is nothing to overflow and the boxes after it follow it.
 * The numeric keyboards (`number_pad`, `phone_pad`, `decimal_pad`) keep digits only. `value` is drawn
 * as given (prefilled): it posts nothing. Web deviation (declared): focus visuals are static, so
 * `focused_background_color`, `focused_border` and `auto_focus` draw the resting cells.
 */
export const pinInputRenderer: BlockRenderer = {
  type: "pin_input",
  // Its row never shrinks, so hugging ancestors are capped at their parent (S25).
  layout: { holdsPinInput: () => true },
  render(data, context, fill) {
    const cell = obj(data.cell) ?? {};
    const config = obj(data.config) ?? {};
    const length = pinLength(data);
    const keyboard = str(config.keyboard_type) ?? "number_pad";
    const value = [...pinValue(data, typeof data.value === "string" ? data.value : "")];
    const mask = config.is_secure === true ? ([...(str(config.obscuring_character) ?? "●")][0] ?? "●") : undefined;
    const width = num(cell.width) ?? 48;
    const spacing = Math.max(0, num(cell.spacing) ?? 8);
    const natural = Math.round((length * Math.max(0, width) + (length - 1) * spacing) * 1000) / 1000;
    return {
      ...box(
        // `position: relative` places the host's hidden field (`pinField`) over the cells.
        { ...sizing(fill, context), ...overflowMargin(context, natural), position: "relative", display: "flex", flexDirection: "row", gap: spacing },
        Array.from({ length }, (_, index) => pinCell(data, cell, width, value[index] === undefined ? undefined : (mask ?? value[index]))),
      ),
      pinField: { inputMode: KEYBOARD_INPUT_MODES[keyboard] ?? "text", maxLength: length, value: value.join(""), enabled: config.is_enabled !== false },
    };
  },
};

/** A `pin_input`'s cell count: `length`, default 4, at least 1. */
function pinLength(data: Data): number {
  return Math.max(1, Math.floor(num(data.length) ?? 4));
}

/** `text` as a `pin_input` holds it: digits only on a numeric keyboard (the default `number_pad`), cut to `length`. */
function pinValue(data: Data, value: string): string {
  const keyboard = str(obj(data.config)?.keyboard_type) ?? "number_pad";
  const numeric = keyboard === "number_pad" || keyboard === "decimal_pad" || keyboard === "phone_pad";
  return [...(numeric ? value.replace(/[^0-9]/g, "") : value)].slice(0, pinLength(data)).join("");
}

/**
 * The end margin that pulls back the row's overflow past a bounded parent narrower than its
 * `natural` width (0 while the parent hugs it); none on an unbounded or a tight width.
 */
function overflowMargin(context: RenderContext, natural: number): Style {
  return context.hugW === true || context.tightW === true ? {} : { marginInlineEnd: `max(min(0px, 100% - ${natural}px), -1000 * 100%)` };
}

/** One cell: a fixed box that never shrinks, its `glyph` (the character or the mask) centered when it holds one. */
function pinCell(data: Data, cell: Data, width: number, glyph: string | undefined): BoxPart {
  return box(
    {
      width,
      height: num(cell.height) ?? 48,
      flexShrink: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: num(cell.corner_radius) ?? 8,
      backgroundColor: cssColor(cell.background_color) ?? "transparent",
      ...joinShadows(borderCss(cell.border)),
    },
    glyph === undefined ? [] : [text(textStyleCss(data.style, { fontSize: 17, color: PRIMARY_COLOR }), glyph, data.style)],
  );
}

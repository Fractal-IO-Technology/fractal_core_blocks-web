import type { Data } from "../block-data.ts";
import { BlockRegistry } from "../block-renderer.ts";
import type { BlockRenderer } from "../block-renderer.ts";
import { cornerRadiiCss } from "../layout/corners.ts";
import { elevationShadowCss, tintOpacity } from "../layout/elevation.ts";
import { sizeOf } from "../layout/fill.ts";
import { nonNegative } from "../layout/metrics.ts";
import { discLayer } from "../layout/paint.ts";
import { withinParent } from "../layout/parent.ts";
import { box, slot, text } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import { renderBlock } from "../render-block.ts";
import type { BoxPart, RenderContext, RenderPart, SearchInput, SlotPart, Style, TextPart } from "../render-tree.ts";
import { borderCss, boxPaintCss, cssColor, joinShadows, paddingCss, resolveEdges, textStyleCss } from "../style.ts";
import type { Edges } from "../style.ts";
import { num, obj, str } from "../values.ts";
import { BODY_LARGE, DISABLED_INK, KEYBOARD_INPUT_MODES, fieldLineHeight, fieldTextStyle } from "./field.ts";
import { iconRenderer } from "./icon.ts";
import { M3 } from "./material.ts";
import type { Ink } from "./material.ts";

/** `_SearchBarDefaultsM3` and `SearchBar` (search_anchor.dart, flutter/flutter main 4f5b758). */
const SEARCH_MIN_WIDTH = 360;
const SEARCH_MAX_WIDTH = 800;
const SEARCH_MIN_HEIGHT = 56;
const SEARCH_PADDING = 8;
const SEARCH_ELEVATION = 6;
/** `_kDisableSearchBarOpacity`. */
const SEARCH_DISABLED_OPACITY = 0.38;
/** colorScheme.surfaceContainerHigh, the default `backgroundColor`. */
const SEARCH_FILL: Ink = { color: "#ECE6F0" };
/** A `leading` / `trailing` item is a Row child: an unbounded width, rigid (Flutter `RenderFlex`). */
const SEARCH_SLOT: RenderContext = { axis: "h", hugW: true, rigid: true };
/** The deprecated `icon` is a contract `icon`, drawn with the built-in icon whatever registry renders the bar. */
const ICONS = BlockRegistry.of(iconRenderer);

/** `submit_label` as the field's `enterkeyhint`; absent = `done` (Flutter's single-line `textInputAction`). */
const SEARCH_ENTER_KEYS: Readonly<Partial<Record<string, SearchInput["enterKeyHint"]>>> = {
  done: "done",
  go: "go",
  send: "send",
  search: "search",
  next: "next",
  return: "enter",
  join: "go",
  route: "go",
  continue: "next",
};
/** `text_capitalization` as the field's `autocapitalize`; absent = `never` (Flutter `TextCapitalization.none`). */
const SEARCH_CAPITALIZATION: Readonly<Partial<Record<string, SearchInput["autoCapitalize"]>>> = {
  never: "none",
  sentences: "sentences",
  words: "words",
  characters: "characters",
};

/**
 * Contract 2.0 `search`, following Flutter `SearchBar` with the Material 3 defaults (S27 with its
 * verified defaults, source corrections and D1–D13). One box, the bar: `ConstrainedBox` → `Material`
 * → `Padding(padding)` → `Row(leading, Expanded(Padding(padding, text)), ...trailing)`.
 *
 * Layout: the constraints (`searchConstraints`: default min 360 × 56, max width 800) enforced into
 * the parent's; the bar fills a bounded width up to the max width (`100%`, capped) and is the max
 * width under an unbounded one (a row child: 800, it overflows a 390 row); without a max width there
 * (D5) the text area is 0 wide and the bar is its padding and items, at least the min width. `size`
 * (an extension, D3) is exact on each axis set, clamped into the constraints, then by the parent. The
 * height is the content (the tallest item, or the text line plus the inner padding) plus the outer
 * padding, at least the min height; the items are centered vertically. A tight parent forces it.
 * `padding` (default horizontal 8; `horizontal_padding` and `spacing` are ignored, D2) insets the row
 * and again the text, so the text sits 8 from an item and 16 from a bare edge; items touch.
 *
 * Content: `leading` and each `trailing` item are slot parts (`leading`, `trailing.<n>`) drawn through
 * their own block (D1), with no `color` in the slot color (`slotDefaults.icon`), `#1D1B20` leading,
 * `#49454F` trailing; the deprecated `icon` payload (no block) is drawn inline as an `icon` leading; no
 * default icon and no clear button (D11). The text is `text` in `style` over bodyLarge (16, letter
 * spacing 0.5, line 24, `#1D1B20`); empty, the hint (`hint_text`, else `placeholder`) in `hint_style`
 * (else `placeholder_style`, else `style`) over the text style, colored by that style's own color else
 * `#49454F`. One line, never wrapped.
 *
 * Paint, bottom to top: the elevation shadow (default 6, `shadow_color` default `#000000`, the CSS M3
 * level), the fill (`gradient`, D8, else `background_color`, else `#ECE6F0`) with the
 * `surface_tint_color` overlay at the elevation's opacity, the pressed (10%) and hovered (8%, web)
 * overlays in `#1D1B20` or `overlay_color` (D7, static), clipped to the shape, the content, then
 * `border` inside the edge, in front. Shape: `capsule` (default), `rect` by `corner_radius` /
 * `corner_radii` (a negative radius counts as 0), `circle` a centered disc of the shorter side (D9).
 * Disabled (`is_enabled` false): opacity 0.38 over the whole bar, no overlays, no press target; a
 * `style` / `hint_style` without a color takes `#1D1B20` at 38% (the defaults keep their colors).
 *
 * Semantics: role searchbox named by the hint, `aria-readonly` when `is_editable` is false,
 * `aria-disabled` when disabled. An editable, enabled bar's line carries its `searchInput`; what a
 * tap, an edit or a submit posts is the interaction layer's. The deprecated common keys are ignored.
 */
export const searchRenderer: BlockRenderer = {
  type: "search",
  // Fills a bounded width unless it has a `size` width; hugs its height.
  layout: { fill: (data) => ({ w: sizeOf(data).width === undefined, h: false }) },
  render(data, context, fill) {
    const enabled = data.is_enabled !== false;
    const editable = data.is_editable !== false;
    const { minW, maxW, minH, maxH } = searchConstraints(data);
    const size = sizeOf(data);
    const exactW = size.width === undefined ? undefined : Math.min(maxW, Math.max(minW, Math.max(0, size.width)));
    const exactH = size.height === undefined ? undefined : Math.min(maxH, Math.max(minH, Math.max(0, size.height)));
    const edges = resolveEdges(data.padding);
    const padding: Edges = edges === undefined ? { top: 0, bottom: 0, start: SEARCH_PADDING, end: SEARCH_PADDING } : nonNegative(edges);
    // D5: no max width under an unbounded parent (Flutter throws): the text area gets 0.
    const noTextRoom = context.hugW === true && exactW === undefined && maxW === Infinity;

    const hint = typeof data.hint_text === "string" ? data.hint_text : typeof data.placeholder === "string" ? data.placeholder : "";
    const line = searchLine(data, hint, enabled, editable);
    const textArea = box(
      noTextRoom
        ? { boxSizing: "border-box", flex: "0 0 auto", width: 0, overflow: "hidden", display: "flex", alignItems: "center", paddingTop: padding.top, paddingBottom: padding.bottom }
        : { boxSizing: "border-box", flex: "1 1 0px", minWidth: 0, display: "flex", alignItems: "center", ...paddingCss(padding) },
      [line],
    );

    // Items: only an `icon` / `icon_button` item takes a slot part (the contract's restricted union); `leading` wins over `icon`.
    const legacyIcon = obj(data.icon);
    const leading: RenderPart | null =
      isSlotBlock(data.leading) ? searchSlot("leading", M3.onSurface) : legacyIcon === undefined ? null : searchLegacyIcon(legacyIcon, M3.onSurface);
    const trailing = (Array.isArray(data.trailing) ? data.trailing : []).flatMap((item, index) =>
      isSlotBlock(item) ? [searchSlot("trailing", M3.onSurfaceVariant, index)] : [],
    );

    // Paint.
    const shape = str(data.shape) ?? "capsule";
    const circle = shape === "circle";
    const radii = circle ? {} : cornerRadiiCss(data, shape === "rect" ? "rect" : "capsule");
    const elevation = Math.max(0, num(data.elevation) ?? SEARCH_ELEVATION);
    const shadow = elevationShadowCss(elevation, data.shadow_color);
    const tint = data.surface_tint_color === undefined ? 0 : tintOpacity(elevation);
    const paint = boxPaintCss({
      color: data.background_color ?? SEARCH_FILL,
      gradient: data.gradient,
      overlays: tint > 0 ? [{ color: data.surface_tint_color, opacity: tint }] : [],
    });
    const layer = (paintCss: Style, behind: boolean): BoxPart =>
      circle ? discLayer(paintCss, behind) : box({ position: "absolute", inset: 0, pointerEvents: "none", ...(behind ? { zIndex: -1 } : {}), ...radii, ...paintCss });
    const overlay = (state: "pressed" | "hovered", alpha: number): BoxPart => {
      const ink = cssColor(data.overlay_color) ?? cssColor(M3.onSurface, alpha);
      const base = circle ? discLayer({ backgroundColor: ink }, true) : layer({ backgroundColor: ink }, true);
      return { ...base, style: { ...base.style, opacity: 0 }, stateLayer: true, barLayer: state };
    };
    const side = borderCss(data.border);

    const placed = withinParent(
      sizing(fill, context, {
        ...(exactW === undefined ? {} : { width: exactW }),
        ...(exactH === undefined ? {} : { height: exactH }),
        ...(exactW === undefined && maxW !== Infinity ? { maxWidth: maxW } : {}),
        ...(exactH === undefined && maxH !== Infinity ? { maxHeight: maxH } : {}),
      }),
      context,
    );
    if (exactH === undefined && minH > 0) placed.minHeight = minH;
    if (noTextRoom && minW > 0) placed.minWidth = minW;

    return {
      ...box(
        {
          ...placed,
          boxSizing: "border-box",
          position: "relative",
          isolation: "isolate",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          ...paddingCss(padding),
          ...radii,
          ...(circle ? {} : { ...paint, ...joinShadows(shadow) }),
          ...(enabled ? {} : { opacity: SEARCH_DISABLED_OPACITY }),
        },
        [
          ...(circle ? [discLayer({ ...paint, ...joinShadows(shadow) }, true)] : []),
          ...(enabled ? [overlay("pressed", 0.1), overlay("hovered", 0.08)] : []),
          ...(leading === null ? [] : [leading]),
          textArea,
          ...trailing,
          ...(side === undefined ? [] : [layer({ boxShadow: side }, false)]),
        ],
      ),
      role: "searchbox" as const,
      ...(hint === "" ? {} : { ariaLabel: hint }),
      ...(editable ? {} : { ariaReadonly: true as const }),
      ...(enabled ? { pressable: true as const, searchBar: true as const } : { ariaDisabled: true as const }),
    };
  },
};

/** The bar's box constraints (D4): `constraints` replaces the default whole; a left-out min is 0, a left-out max unbounded. */
function searchConstraints(data: Data): { minW: number; maxW: number; minH: number; maxH: number } {
  const given = obj(data.constraints);
  const bound = (value: unknown, fallback: number): number => {
    const n = num(value);
    return n === undefined ? fallback : Math.max(0, n);
  };
  const maxW = bound(given?.max_width, given === undefined ? SEARCH_MAX_WIDTH : Infinity);
  const maxH = bound(given?.max_height, Infinity);
  return {
    minW: Math.min(maxW, bound(given?.min_width, given === undefined ? SEARCH_MIN_WIDTH : 0)),
    maxW,
    minH: Math.min(maxH, bound(given?.min_height, given === undefined ? SEARCH_MIN_HEIGHT : 0)),
    maxH,
  };
}

/**
 * The text line: `text` in `style` over bodyLarge, else the hint in the hint style; one line, at
 * least the hint's height. An editable, enabled bar's line carries its keyboard (`searchInput`).
 */
function searchLine(data: Data, hint: string, enabled: boolean, editable: boolean): TextPart {
  const value = typeof data.text === "string" ? data.text : "";
  const ownStyle = obj(data.style);
  const ownHint = obj(data.hint_style) ?? obj(data.placeholder_style);
  // A given style without a color takes the disabled onSurface; the defaults keep theirs (sa 1904, 1908).
  const defaultInk = (given: Data | undefined, normal: Ink): string | undefined => cssColor(given !== undefined && !enabled ? DISABLED_INK : normal);
  const showsHint = value === "";
  const lineStyle = showsHint ? fieldTextStyle(BODY_LARGE, { ...ownStyle, ...ownHint }) : fieldTextStyle(BODY_LARGE, ownStyle);
  const color = showsHint
    ? (cssColor(ownHint?.foreground_color) ??
      (ownHint === undefined ? cssColor(ownStyle?.foreground_color) : undefined) ??
      defaultInk(ownHint ?? ownStyle, M3.onSurfaceVariant))
    : (cssColor(ownStyle?.foreground_color) ?? defaultInk(ownStyle, M3.onSurface));
  const drawn = text(
    {
      ...textStyleCss(lineStyle, { fontSize: BODY_LARGE.font_size }),
      ...(color === undefined ? {} : { color }),
      lineHeight: `${String(fieldLineHeight(lineStyle))}px`,
      // One line even when empty, and at least the hint's: Flutter's InputDecorator keeps the
      // hint's size with or without text (maintainHintSize, S27 D15).
      minHeight: Math.max(fieldLineHeight(fieldTextStyle(BODY_LARGE, ownStyle)), fieldLineHeight(fieldTextStyle(BODY_LARGE, { ...ownStyle, ...ownHint }))),
      whiteSpace: "pre",
      overflow: "hidden",
      ...(showsHint ? { textOverflow: "ellipsis" } : {}),
      flex: "1 1 0px",
      minWidth: 0,
    },
    showsHint ? hint : value,
    lineStyle,
  );
  if (!editable || !enabled) return drawn;
  return {
    ...drawn,
    searchInput: {
      value,
      placeholder: hint,
      inputMode: KEYBOARD_INPUT_MODES[str(data.keyboard_type) ?? "default"] ?? "text",
      enterKeyHint: SEARCH_ENTER_KEYS[str(data.submit_label) ?? "done"] ?? "done",
      autoCapitalize: SEARCH_CAPITALIZATION[str(data.text_capitalization) ?? "never"] ?? "none",
      autoFocus: data.auto_focus === true,
    },
  };
}

/** Whether a `leading` / `trailing` item is an `icon` or `icon_button` block (anything else draws nothing). */
function isSlotBlock(value: unknown): boolean {
  const type = obj(value)?.type;
  return type === "icon" || type === "icon_button";
}

/**
 * A `leading` / `trailing` item: a slot part (so the preview draws it through its own frame and it can
 * be selected there), laid out as a row child and drawn by its own renderer (`icon` S20, `icon_button`
 * S21). `slotDefaults.icon` is the slot color when it sets none (Flutter `IconTheme.merge`): an
 * `icon_button` then uses it as its foreground and its pressed overlay base in every variant.
 */
function searchSlot(key: "leading" | "trailing", color: Ink, index?: number): SlotPart {
  return slot(key, { ...SEARCH_SLOT, slotDefaults: { text: {}, icon: color } }, index);
}

/**
 * The deprecated `icon` (a 1.x payload, not a block): drawn inline as an `icon` leading in the slot
 * color, since it has no node of its own in the structure tree.
 */
function searchLegacyIcon(data: Data, color: Ink): BoxPart | null {
  return renderBlock({ type: "icon", data: cssColor(data.color) === undefined ? { ...data, color } : data }, SEARCH_SLOT, ICONS);
}

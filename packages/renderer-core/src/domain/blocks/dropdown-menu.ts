import type { Data } from "../block-data.ts";
import type { BlockRenderer } from "../block-renderer.ts";
import { elevationShadowCss } from "../layout/elevation.ts";
import { NO_FILL } from "../layout/fill.ts";
import { TAP_TARGET, atLeastZero, nonNegative } from "../layout/metrics.ts";
import { ICON_SIZE, box, icon, text } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { BoxPart, DropdownMenuQuery, IconPart, Style } from "../render-tree.ts";
import { PRIMARY_COLOR, cssColor, resolveEdges, textStyleCss } from "../style.ts";
import type { Edges } from "../style.ts";
import { num, obj, str } from "../values.ts";
import { BODY_LARGE, DISABLED_INK, decoratedField, fieldFrame, fieldTextStyle } from "./field.ts";
import { M3 } from "./material.ts";
import type { Ink } from "./material.ts";

/** Flutter `DropdownMenu` constants (`dropdown_menu.dart`): `_kMinimumWidth`, `_kDefaultHorizontalPadding`, `_kInputStartGap`. */
const MENU_MIN_WIDTH = 112;
const MENU_ENTRY_PADDING = 12;
const MENU_INPUT_START_GAP = 4;
/** The trailing `IconButton` (48) inside `EdgeInsets.all(4)`. */
const MENU_TRAILING_SLOT = 56;
/** M3 `labelLarge`: 14, w500, letter spacing 0.1, height 1.43. */
const LABEL_LARGE: Style = { fontSize: 14, fontWeight: 500, letterSpacing: 0.1, lineHeight: `${String(Math.round(14 * 1.43 * 100) / 100)}px` };
/** The `enable_search` highlight: M3 `onSurface` `#1D1B20` at 12% (dropdown_menu.dart 969–972). */
const MENU_HIGHLIGHT = "rgba(29, 27, 32, 0.12)";
/** M3 `surfaceContainer`, the menu panel (`_MenuDefaultsM3`). */
const MENU_SURFACE: Ink = { color: "#F3EDF7" };
/** A child centered in a slot that never grows or shrinks. */
const CENTERED: Style = { flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center" };

/** One `DropdownMenuEntry` as the renderer reads it. */
export interface MenuEntry {
  readonly value: string;
  readonly label: string;
  readonly leading?: Data;
  readonly trailing?: Data;
  readonly enabled: boolean;
}

/**
 * Contract 2.0 `dropdown_menu`, following Flutter `DropdownMenu` / `_RenderDropdownMenuBody` with
 * the Material 3 defaults (S26, verified L73). The block's frame holds the anchor, a `text_field`
 * model (S24, `decoratedField`) with the `outline` variant by default, then hidden width sizers.
 *
 * - Anchor: `label` / `hint_text` / `helper_text` / `error_text`, the selected label (`initial_selection`,
 *   no event) in `text_style` (bodyLarge), `text_align`, `max_lines`, `decoration`; the `leading_icon`
 *   in a slot at least 48 × 48, the trailing icon (`trailing_icon`, absent = `arrow_drop_down`) in a
 *   56 × 56 slot (`show_trailing_icon: false` drops it); icons 24 `#49454F`. Outline: 12 / 20 / 12 /
 *   12 + 24 = 56 tall. Disabled: text, label and icons `#1D1B20` at 38%, outline 12%.
 * - Width: `expanded_insets` fills the parent minus its start / end (top / bottom ignored); else
 *   `width`, clamped to the parent; else Flutter's intrinsic width: the widest of the entries (start 12
 *   + 4 + labelLarge label + end 12, entry icons 24 + 12 each, at least 64) and the `label` (+ 8,
 *   bodyLarge), plus the trailing slot (56) and the leading icon + 16 (16 alone), at least 112, clamped
 *   to a bounded parent. CSS gets it from the sizers: each is one of those widths (padding included),
 *   laid out at height 0 and hidden, and the anchor's own width does not count (`contain:
 *   inline-size`). Never greedy, never a flex child.
 * - Menu (D1, `menu`): a panel under the anchor at its start, at least as wide as the anchor (`width`
 *   when set), capped by `menu_style.max_width` unless `menu_height` is set; `#F3EDF7`, elevation 3,
 *   radius 4, vertical padding 8 (`menu_style`), `menu_height` its max height (scrolling). Entries at
 *   least 64 × 48, start 12 (the field's 48 leading slot when the field has a leading icon and the
 *   entry has none), end 12, label 4 more in labelLarge `#1D1B20`, icons 24 `#49454F` 12 from it,
 *   disabled at 38%; `enable_search` highlights the first entry whose label contains the field text
 *   (`#1D1B20` at 12%, `menuSearch`).
 *
 * - Text input (`query`): with `request_focus_on_tap` (default false on all three, D5) the field's
 *   text line is an input (`TextPart.input`) starting with the selected label; typing filters the
 *   entries when `enable_filter` and moves the `enable_search` highlight, and posts nothing. Without
 *   it the field is read-only, the mobile default. Selecting and typing are the interaction layer's.
 *
 * Web deviations (declared): the static preview draws the closed menu; the panel is in the model for
 * a host that opens it. `menu_style.min_width` has no effect (D4). The common keys other than `id` /
 * `events` are ignored.
 */
export const dropdownMenuRenderer: BlockRenderer = {
  type: "dropdown_menu",
  render(data, context) {
    const entries = dropdownEntries(data);
    const enabled = data.is_enabled !== false;
    const iconInk = cssColor(enabled ? M3.onSurfaceVariant : DISABLED_INK) ?? PRIMARY_COLOR;
    const glyphOf = (raw: Data, color = iconInk): IconPart => icon(raw, { name: "", size: ICON_SIZE, color });
    const label = str(data.label);
    const selected = entries.find((entry) => entry.value === str(data.initial_selection));
    const leading = obj(data.leading_icon);
    const showTrailing = data.show_trailing_icon !== false;
    const editable = data.request_focus_on_tap === true;

    const trailingSlot = (open: boolean): BoxPart => {
      const own = obj(open ? data.selected_trailing_icon : data.trailing_icon);
      return box({ ...CENTERED, minWidth: MENU_TRAILING_SLOT, minHeight: MENU_TRAILING_SLOT }, [own === undefined ? dropArrow(open, iconInk, ICON_SIZE) : glyphOf(own)]);
    };
    const leadingSize = leading === undefined ? 0 : Math.max(0, num(leading.icon_size) ?? ICON_SIZE);
    const prefix = leading === undefined ? undefined : box({ ...CENTERED, minWidth: TAP_TARGET, minHeight: TAP_TARGET }, [glyphOf(leading)]);

    // Frame width (`_RenderDropdownMenuBody`): `expanded_insets`, `width`, or the intrinsic width.
    const bounded = context.hugW !== true;
    const insetEdges = Array.isArray(data.expanded_insets) && bounded ? nonNegative(resolveEdges(data.expanded_insets)) : undefined;
    const width = atLeastZero(data.width);
    const placed: Style = { ...sizing(NO_FILL, context), position: "relative", flex: "0 0 auto" };
    const widthCss = frameWidth(insetEdges, width, bounded);
    const sizers = insetEdges !== undefined || width !== undefined ? [] : widthSizers(data, entries, label, (showTrailing ? MENU_TRAILING_SLOT : 0) + 16 + leadingSize);

    // The anchor: a `text_field` model with this menu's slots.
    const anchorData = fieldData(data, selected, label, enabled);
    const anchorFrame: Style = { flex: "0 0 auto", width: "100%", contain: "inline-size" };
    const fieldWith = (suffix: BoxPart | undefined): BoxPart =>
      fieldFrame(anchorFrame, decoratedField(anchorData, context, { ...(prefix === undefined ? {} : { prefix }), ...(suffix === undefined ? {} : { suffix }), ...(editable ? { editable: true } : {}) }));
    const field = fieldWith(showTrailing ? trailingSlot(false) : undefined);

    const panel = menuPanel(data, entries, selected, insetEdges, width, leading !== undefined, enabled, glyphOf);

    const sizerBox =
      sizers.length === 0
        ? []
        : [box({ height: 0, overflow: "hidden", visibility: "hidden", display: "flex", flexDirection: "column", alignItems: "flex-start", pointerEvents: "none" }, sizers)];
    const frame = box({ ...placed, ...widthCss, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "stretch" }, [field, ...sizerBox]);
    const openTrailing = showTrailing ? trailingSlot(true) : undefined;
    const openChildren = openTrailing === undefined ? frame.children : [fieldWith(openTrailing), ...sizerBox];
    const query: DropdownMenuQuery | undefined = editable ? { text: selected?.label ?? "", filter: data.enable_filter === true, search: data.enable_search !== false } : undefined;
    return { ...frame, menu: { panel, ...(openTrailing === undefined ? {} : { openTrailing }), openChildren, ...(query === undefined ? {} : { query }) } };
  },
};

/** `entries` (Flutter `dropdownMenuEntries`), else the deprecated `items` as entries with value = label. */
export function dropdownEntries(data: Data): MenuEntry[] {
  if (Array.isArray(data.entries)) {
    return data.entries.flatMap((raw) => {
      const entry = obj(raw);
      const value = str(entry?.value);
      const label = str(entry?.label);
      if (entry === undefined || value === undefined || label === undefined) return [];
      const leading = obj(entry.leading_icon);
      const trailing = obj(entry.trailing_icon);
      return [{ value, label, ...(leading === undefined ? {} : { leading }), ...(trailing === undefined ? {} : { trailing }), enabled: entry.is_enabled !== false }];
    });
  }
  return Array.isArray(data.items) ? data.items.flatMap((item) => (typeof item === "string" ? [{ value: item, label: item, enabled: true }] : [])) : [];
}

/** The index of the first enabled entry whose label contains `needle` (lowercased), `-1` for none or an empty needle (Flutter `search`). */
export function menuSearch(entries: readonly { readonly label: string; readonly enabled: boolean }[], needle: string): number {
  return needle === "" ? -1 : entries.findIndex((entry) => entry.enabled && entry.label.toLowerCase().includes(needle));
}

/** The frame's width: `expanded_insets` fills the parent less its start / end, else `width`, else the intrinsic width (at least 112). */
function frameWidth(insetEdges: Edges | undefined, width: number | undefined, bounded: boolean): Style {
  if (insetEdges !== undefined) {
    return {
      width: "100%",
      alignSelf: "stretch",
      ...(insetEdges.start ? { paddingInlineStart: insetEdges.start } : {}),
      ...(insetEdges.end ? { paddingInlineEnd: insetEdges.end } : {}),
    };
  }
  if (width !== undefined) return { width, ...(bounded ? { maxWidth: "100%" } : {}) };
  return { width: "max-content", minWidth: bounded ? `min(${String(MENU_MIN_WIDTH)}px, 100%)` : MENU_MIN_WIDTH, ...(bounded ? { maxWidth: "100%" } : {}) };
}

/** The width sizers: each entry button and the label, plus `extra` (the trailing slot and the leading icon + 16). */
function widthSizers(data: Data, entries: readonly MenuEntry[], label: string | undefined, extra: number): BoxPart[] {
  const entryIcon = (raw: Data | undefined): number => (raw === undefined ? 0 : Math.max(0, num(raw.icon_size) ?? ICON_SIZE) + MENU_ENTRY_PADDING);
  const fieldStyle = fieldTextStyle(BODY_LARGE, data.text_style);
  const sizerCss: Style = { boxSizing: "border-box", flex: "0 0 auto", whiteSpace: "pre" };
  return [
    ...entries.map((entry) =>
      box(
        {
          ...sizerCss,
          paddingInlineStart: MENU_ENTRY_PADDING + entryIcon(entry.leading) + MENU_INPUT_START_GAP,
          paddingInlineEnd: MENU_ENTRY_PADDING + entryIcon(entry.trailing) + extra,
          minWidth: 64 + extra,
        },
        [text({ ...LABEL_LARGE }, entry.label)],
      ),
    ),
    ...(label === undefined
      ? []
      : [box({ ...sizerCss, paddingInlineStart: 4, paddingInlineEnd: 4 + extra }, [text(textStyleCss(fieldStyle, { fontSize: BODY_LARGE.font_size }), label, fieldStyle)])]),
  ];
}

/** The anchor's `text_field` data: the selected label in `text_style`, the menu's texts over its `decoration` (outline unless `underline`). */
function fieldData(data: Data, selected: MenuEntry | undefined, label: string | undefined, enabled: boolean): Data {
  const decoration = obj(data.decoration);
  return {
    text: selected?.label ?? "",
    ...(data.text_style === undefined ? {} : { style: data.text_style }),
    config: { is_enabled: enabled, ...(data.max_lines === undefined ? {} : { max_lines: data.max_lines }), ...(data.text_align === undefined ? {} : { text_alignment: data.text_align }) },
    decoration: {
      ...decoration,
      variant: decoration?.variant === "underline" ? "underline" : "outline",
      ...(label === undefined ? {} : { label_text: label }),
      ...(data.hint_text === undefined ? {} : { hint_text: data.hint_text }),
      ...(data.helper_text === undefined ? {} : { helper_text: data.helper_text }),
      ...(data.error_text === undefined ? {} : { error_text: data.error_text }),
    },
  };
}

/** The menu panel (`MenuAnchor`, `_MenuDefaultsM3`, `menu_style`) and its entries, each carrying `menuEntry`. */
function menuPanel(
  data: Data,
  entries: readonly MenuEntry[],
  selected: MenuEntry | undefined,
  insetEdges: Edges | undefined,
  width: number | undefined,
  fieldHasLeading: boolean,
  enabled: boolean,
  glyphOf: (raw: Data, color?: string) => IconPart,
): BoxPart {
  const style = obj(data.menu_style) ?? {};
  const menuHeight = atLeastZero(data.menu_height);
  const maxWidth = menuHeight === undefined ? atLeastZero(style.max_width) : undefined;
  const elevation = Math.max(0, num(style.elevation) ?? 3);
  const shadow = elevationShadowCss(elevation, undefined);
  const startInset = insetEdges?.start ?? 0;
  const anchorWidth = insetEdges === undefined ? "100%" : `calc(100% - ${String(startInset + insetEdges.end)}px)`;
  const minWidth =
    width !== undefined && insetEdges === undefined
      ? maxWidth === undefined
        ? width
        : Math.min(width, maxWidth)
      : maxWidth === undefined
        ? anchorWidth
        : `min(${anchorWidth}, ${String(maxWidth)}px)`;
  const highlight = data.enable_search !== false && selected !== undefined ? menuSearch(entries, selected.label.toLowerCase()) : -1;
  const fieldLeading = fieldHasLeading ? TAP_TARGET : undefined;
  const items = entries.map((entry, index): BoxPart => {
    const ink = cssColor(entry.enabled ? M3.onSurface : DISABLED_INK) ?? PRIMARY_COLOR;
    const entryIconInk = cssColor(entry.enabled ? M3.onSurfaceVariant : DISABLED_INK) ?? PRIMARY_COLOR;
    return {
      ...box(
        {
          boxSizing: "border-box",
          flex: "0 0 auto",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: MENU_ENTRY_PADDING,
          minWidth: 64,
          minHeight: TAP_TARGET,
          paddingInlineStart: entry.leading === undefined ? (fieldLeading ?? MENU_ENTRY_PADDING) : MENU_ENTRY_PADDING,
          paddingInlineEnd: MENU_ENTRY_PADDING,
          cursor: entry.enabled && enabled ? "pointer" : "default",
          ...(index === highlight ? { backgroundColor: MENU_HIGHLIGHT } : {}),
        },
        [
          ...(entry.leading === undefined ? [] : [glyphOf(entry.leading, entryIconInk)]),
          text(
            { ...LABEL_LARGE, color: ink, paddingInlineStart: MENU_INPUT_START_GAP, flex: "1 1 auto", minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
            entry.label,
          ),
          ...(entry.trailing === undefined ? [] : [glyphOf(entry.trailing, entryIconInk)]),
        ],
      ),
      menuEntry: { value: entry.value, label: entry.label, enabled: entry.enabled && enabled },
    };
  });
  return box(
    {
      position: "absolute",
      top: "100%",
      insetInlineStart: startInset,
      zIndex: 20,
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      minWidth,
      ...(maxWidth === undefined ? {} : { maxWidth }),
      ...(menuHeight === undefined ? {} : { maxHeight: menuHeight, overflowY: "auto" }),
      paddingTop: 8,
      paddingBottom: 8,
      backgroundColor: cssColor(style.background_color) ?? cssColor(MENU_SURFACE),
      borderRadius: Math.max(0, num(style.corner_radius) ?? 4),
      ...(shadow === undefined ? {} : { boxShadow: shadow }),
    },
    items,
  );
}

/** Material `Icons.arrow_drop_down` / `arrow_drop_up` (a 10 × 5 triangle in a 24 box), drawn with borders. */
function dropArrow(up: boolean, color: string, size: number): BoxPart {
  const side = (5 * size) / ICON_SIZE;
  const edge = `${String(side)}px solid ${color}`;
  const clear = `${String(side)}px solid transparent`;
  return box({ flex: "0 0 auto", width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center" }, [
    box({ width: 0, height: 0, borderInlineStart: clear, borderInlineEnd: clear, ...(up ? { borderBottom: edge } : { borderTop: edge }) }),
  ]);
}

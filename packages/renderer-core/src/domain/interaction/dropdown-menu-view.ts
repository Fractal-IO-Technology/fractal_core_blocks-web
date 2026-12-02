import type { BoxPart, DropdownMenuQuery, RenderPart, Style } from "../render-tree.ts";

/** What a host needs to draw a `dropdown_menu` frame as a menu that opens (S26 D1); see {@link dropdownMenuView}. */
export interface DropdownMenuView {
  /** The frame's children with the menu closed, and while it is open (the trailing icon swapped). */
  readonly closed: readonly RenderPart[];
  readonly open: readonly RenderPart[];
  /** The panel's style: absolutely placed under the anchor, inside the frame (`position: relative`). */
  readonly panel: Style;
  /** The entries in menu order: their box style and content, and whether a click selects them. */
  readonly entries: readonly DropdownMenuViewEntry[];
  /** With `request_focus_on_tap`: the field takes text, filtered through {@link dropdownMenuTyping}. */
  readonly query?: DropdownMenuQuery;
}

/** One menu entry of a {@link DropdownMenuView}. */
export interface DropdownMenuViewEntry {
  readonly value: string;
  readonly label: string;
  readonly enabled: boolean;
  readonly style: Style;
  readonly children: readonly RenderPart[];
}

/** The `enable_search` highlight of a menu entry: `#1D1B20` at 12%. */
const MENU_HIGHLIGHT = "rgba(29, 27, 32, 0.12)";

/**
 * The menu of a rendered `dropdown_menu` frame, ready for a host to open, or `undefined` for any
 * other part (the Fractal composer's `dropdownMenuView`).
 */
export function dropdownMenuView(part: BoxPart): DropdownMenuView | undefined {
  const menu = part.menu;
  if (menu === undefined) return undefined;
  const entries = menu.panel.children.flatMap((child): DropdownMenuViewEntry[] =>
    child.kind === "box" && child.menuEntry !== undefined ? [{ ...child.menuEntry, style: child.style, children: child.children }] : [],
  );
  return { closed: part.children, open: menu.openChildren, panel: menu.panel.style, entries, ...(menu.query === undefined ? {} : { query: menu.query }) };
}

/**
 * The menu entries a `dropdown_menu` shows while its field holds `text` (Flutter `DropdownMenu`
 * `filter` / `search`; the Fractal composer's `dropdownMenuTyping`). `typed`: the user has typed
 * since the menu last opened or an entry was selected (Flutter `_enableFilter`, cleared on both).
 * With `query.filter` and `typed`, only the entries whose label contains `text`, ignoring case; with
 * `query.search`, the first shown enabled entry whose label contains a non-empty `text` gets the
 * highlight and no other does. Typing never posts an event: only selecting an entry does
 * (`dropdownMenuSelect`). Without a `query` the entries are returned as they are.
 */
export function dropdownMenuTyping<E extends { readonly label: string; readonly enabled: boolean; readonly style: Style }>(
  query: DropdownMenuQuery | undefined,
  entries: readonly E[],
  text: string,
  typed: boolean,
): readonly E[] {
  if (query === undefined) return entries;
  const needle = text.toLowerCase();
  const shown = query.filter && typed ? entries.filter((entry) => entry.label.toLowerCase().includes(needle)) : entries;
  const highlight = query.search ? menuSearch(shown, needle) : -1;
  return shown.map((entry, index) => {
    const style: Style = { ...entry.style };
    Reflect.deleteProperty(style, "backgroundColor");
    return { ...entry, style: index === highlight ? { ...style, backgroundColor: MENU_HIGHLIGHT } : style };
  });
}

/** Flutter `DropdownMenu` `search`: the first enabled entry whose label contains `needle` (lower case), -1 for an empty one. */
function menuSearch(entries: readonly { readonly label: string; readonly enabled: boolean }[], needle: string): number {
  return needle === "" ? -1 : entries.findIndex((entry) => entry.enabled && entry.label.toLowerCase().includes(needle));
}

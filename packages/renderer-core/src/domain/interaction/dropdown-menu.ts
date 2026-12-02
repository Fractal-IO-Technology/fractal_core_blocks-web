import type { BlockEvent } from "../events.ts";
import { obj, str } from "../values.ts";
import type { LooseData } from "../values.ts";
import { posted } from "./declared-events.ts";

/** One selectable entry of a `dropdown_menu`. */
interface MenuEntry {
  readonly value: string;
  readonly label: string;
  readonly enabled: boolean;
}

/** What selecting an entry of a `dropdown_menu` does: the selection it then holds and the events it posts. */
export interface MenuSelection {
  /** The `value` of the selected entry, or `null` when no entry is selected. */
  readonly value: string | null;
  /** The label the field shows for the selected entry, absent when none is selected. */
  readonly label?: string;
  readonly events: readonly BlockEvent[];
}

/** `entries` (each with a `value` and a `label`), else the deprecated `items` as entries whose value is the label. */
function menuEntries(data: LooseData): MenuEntry[] {
  if (Array.isArray(data.entries)) {
    return data.entries.flatMap((raw) => {
      const entry = obj(raw);
      const value = str(entry?.value);
      const label = str(entry?.label);
      return entry === undefined || value === undefined || label === undefined ? [] : [{ value, label, enabled: entry.is_enabled !== false }];
    });
  }
  return Array.isArray(data.items) ? data.items.flatMap((item) => (typeof item === "string" ? [{ value: item, label: item, enabled: true }] : [])) : [];
}

/** The entry `initial_selection` names, if any. */
function selectedEntry(data: LooseData, entries: readonly MenuEntry[]): MenuEntry | undefined {
  const initial = str(data.initial_selection);
  return entries.find((entry) => entry.value === initial);
}

/** A selection of `entry`, or of nothing. */
function selection(entry: MenuEntry | undefined, events: readonly BlockEvent[]): MenuSelection {
  return entry === undefined ? { value: null, events } : { value: entry.value, label: entry.label, events };
}

/**
 * The user selecting the entry whose `value` is `value`: that entry becomes the selection and the
 * first declared `on_change` is posted, even when it was already selected. A disabled menu, a
 * disabled entry or an unknown value keeps the current selection (the entry `initial_selection`
 * names, if any) and posts nothing.
 */
export function dropdownMenuSelect(data: LooseData, value: string): MenuSelection {
  const entries = menuEntries(data);
  const chosen = entries.find((entry) => entry.value === value);
  if (data.is_enabled === false || chosen === undefined || !chosen.enabled) return selection(selectedEntry(data, entries), []);
  return selection(chosen, posted(data, "on_change"));
}

/** The value a `dropdown_menu` holds: the `value` of the entry `initial_selection` names, `null` when it names none. */
export function dropdownMenuValue(data: LooseData): string | null {
  return selectedEntry(data, menuEntries(data))?.value ?? null;
}

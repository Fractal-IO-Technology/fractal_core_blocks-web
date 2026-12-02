import type { BlockEvent } from "../events.ts";
import type { LooseData } from "../values.ts";
import type { InputChange } from "./declared-events.ts";
import { posted } from "./declared-events.ts";
import { gestureEvents } from "./gestures.ts";

/** The text a `search` holds: `text`, empty when absent. */
export function searchText(data: LooseData): string {
  return typeof data.text === "string" ? data.text : "";
}

/** Whether a `search` takes text: enabled and editable (`is_editable` not false). */
function takesText(data: LooseData): boolean {
  return data.is_enabled !== false && data.is_editable !== false;
}

/** One tap on a `search` bar, editable or read-only: the first declared `on_tap`. A disabled bar posts nothing. */
export function searchTap(data: LooseData): BlockEvent[] {
  return gestureEvents(data, "on_tap");
}

/**
 * A user edit of a `search` field: the field then holds `text`, and when that differs from the
 * text it held the first declared `on_change` is posted. A read-only or disabled bar keeps its text
 * and posts nothing.
 */
export function searchEdit(data: LooseData, text: string): InputChange<string> {
  const current = searchText(data);
  if (!takesText(data)) return { value: current, events: [] };
  return { value: text, events: text === current ? [] : posted(data, "on_change") };
}

/**
 * The keyboard's submit key on a `search` field: the first declared `on_complete`, even with an
 * empty text. A read-only or disabled bar posts nothing.
 */
export function searchSubmit(data: LooseData): BlockEvent[] {
  return takesText(data) ? posted(data, "on_complete") : [];
}

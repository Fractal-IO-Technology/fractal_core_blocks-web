import { num, obj, str } from "../values.ts";
import type { LooseData } from "../values.ts";
import { graphemes, truncateToCharacters } from "./characters.ts";
import type { InputChange } from "./declared-events.ts";
import { posted } from "./declared-events.ts";
import { isEnabled } from "./gestures.ts";

/** The keyboards that only produce digits, so a `pin_input` keeps digits only. */
const NUMERIC_KEYBOARDS: readonly string[] = ["number_pad", "phone_pad", "decimal_pad"];

/** A `pin_input`'s cell count: `length`, default 4, at least 1. */
function pinLength(data: LooseData): number {
  return Math.max(1, Math.floor(num(data.length) ?? 4));
}

/**
 * `text` as a `pin_input` holds it: on a numeric keyboard (the default `number_pad`) only ASCII
 * digits survive, one user-perceived character at a time (a digit with a combining mark is dropped),
 * then it is cut to `length` characters.
 */
function pinValue(data: LooseData, text: string): string {
  const keyboard = str(obj(data.config)?.keyboard_type) ?? "number_pad";
  const kept = NUMERIC_KEYBOARDS.includes(keyboard) ? graphemes(text).filter((character) => /^[0-9]$/.test(character)).join("") : text;
  return truncateToCharacters(kept, pinLength(data));
}

/** The value a `pin_input` holds: its `value` as the field keeps it (see `pinValue`), empty when absent. */
export function pinInputValue(data: LooseData): string {
  return pinValue(data, typeof data.value === "string" ? data.value : "");
}

/**
 * The user typing `text` into a `pin_input`: the value it then holds, and when that differs from
 * the current `value` the first declared `on_change`, followed by the first `on_complete` when the
 * value reaches `length` from below, unless `config.auto_submit` is false. A disabled field
 * (`config.is_enabled` false) keeps its value and posts nothing.
 */
export function pinInputEdit(data: LooseData, text: string): InputChange<string> {
  const current = pinInputValue(data);
  if (!isEnabled(data)) return { value: current, events: [] };
  const value = pinValue(data, text);
  if (value === current) return { value, events: [] };
  const length = pinLength(data);
  const completes = obj(data.config)?.auto_submit !== false && graphemes(value).length === length && graphemes(current).length < length;
  return { value, events: [...posted(data, "on_change"), ...(completes ? posted(data, "on_complete") : [])] };
}

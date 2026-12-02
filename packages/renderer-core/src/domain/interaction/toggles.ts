import type { LooseData } from "../values.ts";
import type { InputChange } from "./declared-events.ts";
import { posted } from "./declared-events.ts";

/** The value a `check_box` holds: `is_checked`; `null` (mixed) only with `tristate`; anything else false. */
export function checkBoxValue(data: LooseData): boolean | null {
  if (data.is_checked === null) return data.tristate === true ? null : false;
  return data.is_checked === true;
}

/**
 * What one tap on a `check_box` does: false becomes true, true becomes null with `tristate` (else
 * false), null becomes false; the first declared `on_change` is posted. A disabled box keeps its
 * value and posts nothing.
 */
export function checkBoxToggle(data: LooseData): InputChange<boolean | null> {
  const current = checkBoxValue(data);
  if (data.is_enabled === false) return { value: current, events: [] };
  const value = current === false ? true : current === true && data.tristate === true ? null : false;
  return { value, events: posted(data, "on_change") };
}

/**
 * What one tap on a `bell_toggle` does: `is_on` (default false) flips and the first declared
 * `on_change` is posted. A disabled toggle keeps its value and posts nothing.
 */
export function bellToggleTap(data: LooseData): InputChange<boolean> {
  const current = bellToggleValue(data);
  if (data.is_enabled === false) return { value: current, events: [] };
  return { value: !current, events: posted(data, "on_change") };
}

/** The value a `bell_toggle` holds: `is_on`, false when absent. */
export function bellToggleValue(data: LooseData): boolean {
  return data.is_on === true;
}

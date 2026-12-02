import type { BlockEvent } from "../events.ts";
import { num, obj } from "../values.ts";
import type { LooseData } from "../values.ts";
import { truncateToCharacters } from "./characters.ts";
import type { InputChange } from "./declared-events.ts";
import { posted } from "./declared-events.ts";
import { isEnabled } from "./gestures.ts";

/** Whether a `text_field` takes input: enabled (`config.is_enabled`) and not `config.read_only`. */
function takesInput(data: LooseData): boolean {
  return isEnabled(data) && obj(data.config)?.read_only !== true;
}

/** The text a `text_field` holds: `text`, empty when absent. */
export function textFieldText(data: LooseData): string {
  return typeof data.text === "string" ? data.text : "";
}

/**
 * A user edit of a `text_field`: the field then holds `text`, cut to `decoration.max_length`
 * user-perceived characters, and when that differs from the text it held the first declared
 * `on_change` is posted. A disabled or read-only field keeps its text and posts nothing.
 */
export function textFieldEdit(data: LooseData, text: string): InputChange<string> {
  const current = textFieldText(data);
  if (!takesInput(data)) return { value: current, events: [] };
  const maxLength = num(obj(data.decoration)?.max_length);
  const value = maxLength === undefined ? text : truncateToCharacters(text, Math.floor(maxLength));
  return { value, events: value === current ? [] : posted(data, "on_change") };
}

/**
 * The keyboard's submit key on a `text_field`: the first declared `on_complete`. A disabled or
 * read-only field posts nothing.
 */
export function textFieldSubmit(data: LooseData): BlockEvent[] {
  return takesInput(data) ? posted(data, "on_complete") : [];
}

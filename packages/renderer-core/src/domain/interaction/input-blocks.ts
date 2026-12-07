import type { BlockEvent } from "../events.ts";
import type { LooseData } from "../values.ts";
import type { InputChange } from "./declared-events.ts";
import { dropdownMenuSelect, dropdownMenuValue } from "./dropdown-menu.ts";
import { gestureEvents } from "./gestures.ts";
import type { TapGesture } from "./gestures.ts";
import { pinInputEdit, pinInputValue } from "./pin-input.ts";
import { searchEdit, searchSubmit, searchTap, searchText } from "./search.ts";
import { textFieldEdit, textFieldSubmit, textFieldText } from "./text-field.ts";
import { bellToggleTap, bellToggleValue, checkBoxToggle, checkBoxValue } from "./toggles.ts";

/**
 * The value an input block puts in an action's `values` (`@fractalio/spec` README, "Input blocks"):
 * the text of a `text_field`, `pin_input` or `search`, the state of a `check_box` or `bell_toggle`,
 * the selected `value` of a `dropdown_menu`, or `null` for an input with no value.
 */
export type InputValue = string | boolean | null;

/** What a user does to a block: a gesture, an edit of its text, the keyboard's submit key, or picking a menu entry. */
export type BlockInteraction =
  | { readonly kind: "gesture"; readonly gesture: TapGesture }
  | { readonly kind: "edit"; readonly text: string }
  | { readonly kind: "submit" }
  | { readonly kind: "select"; readonly value: string };

/**
 * What an interaction does to a block: the data `patch` that gives it its new state, merged over
 * its data (absent when its state does not change), and the events it posts, in order.
 */
export interface InteractionOutcome {
  readonly patch?: LooseData;
  readonly events: readonly BlockEvent[];
}

/**
 * How one input block type behaves (Strategy): the data key that gives it its value, the value it
 * holds, and what a tap, an edit, a submit or a selection does to it. An absent member means the
 * interaction posts nothing and changes nothing. Every patch an interaction makes is under `key`.
 */
interface InputBlock {
  readonly key: string;
  value(data: LooseData): InputValue;
  /** A tap; absent: the block takes focus or opens, and posts nothing (Android emits no `on_tap` there). */
  tap?(data: LooseData): InteractionOutcome;
  edit?(data: LooseData, text: string): InteractionOutcome;
  submit?(data: LooseData): readonly BlockEvent[];
  select?(data: LooseData, value: string): InteractionOutcome;
}

const NOTHING: InteractionOutcome = { events: [] };

/** The blocks that take a tap and no other gesture: a double tap or a long press on an `avatar` or an `avatar_group` never fires (S8, S9). */
const TAP_ONLY: ReadonlySet<string> = new Set(["avatar", "avatar_group"]);

/** An input change as an outcome that patches `key` with the value it then holds. */
function patching<V>(key: string, change: InputChange<V>): InteractionOutcome {
  return { patch: { [key]: change.value }, events: change.events };
}

/** The six input blocks of the contract, keyed by type (Registry); no other block is an input. */
const INPUT_BLOCKS: ReadonlyMap<string, InputBlock> = new Map<string, InputBlock>([
  ["text_field", { key: "text", value: textFieldText, edit: (data, text) => patching("text", textFieldEdit(data, text)), submit: textFieldSubmit }],
  ["search", { key: "text", value: searchText, tap: (data) => ({ events: searchTap(data) }), edit: (data, text) => patching("text", searchEdit(data, text)), submit: searchSubmit }],
  ["pin_input", { key: "value", value: pinInputValue, edit: (data, text) => patching("value", pinInputEdit(data, text)) }],
  ["check_box", { key: "is_checked", value: checkBoxValue, tap: (data) => patching("is_checked", checkBoxToggle(data)) }],
  ["bell_toggle", { key: "is_on", value: bellToggleValue, tap: (data) => patching("is_on", bellToggleTap(data)) }],
  [
    "dropdown_menu",
    {
      key: "initial_selection",
      value: dropdownMenuValue,
      select: (data, value) => {
        const selected = dropdownMenuSelect(data, value);
        return selected.value === null ? { events: selected.events } : { patch: { initial_selection: selected.value }, events: selected.events };
      },
    },
  ],
]);

/** Whether blocks of `type` are inputs, whose value an action carries in `values`. */
export function isInputBlock(type: string): boolean {
  return INPUT_BLOCKS.has(type);
}

/** The value an input block of `type` holds with `data`; `undefined` when `type` is not an input. */
export function inputValueOf(type: string, data: LooseData): InputValue | undefined {
  return INPUT_BLOCKS.get(type)?.value(data);
}

/**
 * The key of an input block's `data` that gives it its own value (`@fractalio/spec` README,
 * "Listening": a `set` that names it replaces what the user typed or chose); `undefined` when
 * `type` is not an input. The README lists `text` for `pin_input`, whose contract key is `value`:
 * this is the key the block reads its value from and the user's edits are patched under.
 */
export function inputValueKey(type: string): string | undefined {
  return INPUT_BLOCKS.get(type)?.key;
}

/**
 * Whether an input of `type` with `data` holds the value `patch` gives it, the user's value: false
 * when the block can no longer hold it (a `dropdown_menu` without the selected entry, a `pin_input`
 * too short for it), and for a block that is not an input.
 */
export function holdsValue(type: string, data: LooseData, patch: LooseData): boolean {
  const key = inputValueKey(type);
  return key !== undefined && Object.is(inputValueOf(type, { ...data, ...patch }), patch[key]);
}

/**
 * What `interaction` does to a block of `type` with `data`, through the core's interaction helpers.
 * A tap on an input is its own (a toggle, a search bar's `on_tap`); on any other block, and for a
 * double tap or a long press on any block, it posts the first event the block declares for the
 * gesture. A disabled block posts nothing and keeps its state.
 */
export function blockInteraction(type: string, data: LooseData, interaction: BlockInteraction): InteractionOutcome {
  const input = INPUT_BLOCKS.get(type);
  switch (interaction.kind) {
    case "gesture":
      if (interaction.gesture !== "on_tap" && TAP_ONLY.has(type)) return NOTHING;
      if (interaction.gesture === "on_tap" && input !== undefined) return input.tap?.(data) ?? NOTHING;
      return { events: gestureEvents(data, interaction.gesture) };
    case "edit":
      return input?.edit?.(data, interaction.text) ?? NOTHING;
    case "submit":
      return { events: input?.submit?.(data) ?? [] };
    case "select":
      return input?.select?.(data, interaction.value) ?? NOTHING;
  }
}

/** Whether `interaction` would post an event or change the state of a block of `type` with `data`. */
export function respondsTo(type: string, data: LooseData, interaction: BlockInteraction): boolean {
  const { patch, events } = blockInteraction(type, data, interaction);
  return events.length > 0 || changes(type, data, patch);
}

/**
 * Whether merging `patch` over the data of an input of `type` changes the value it holds: a patch
 * that only spells out the value the block already had (a disabled check box's absent
 * `is_checked` as `false`) is no change.
 */
export function changes(type: string, data: LooseData, patch: LooseData | undefined): boolean {
  return patch !== undefined && !Object.is(inputValueOf(type, data), inputValueOf(type, { ...data, ...patch }));
}

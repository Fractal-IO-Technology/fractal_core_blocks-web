/**
 * Block interaction: pure functions that turn a gesture or an edit on a block into the events the
 * block declares and, for an input block, the value it then holds. A host applies the value as a
 * data patch over the block and hands the events to the action session. Each function reads the
 * block's `data` as `dataOf` decodes it; `event_data` is always returned unchanged.
 */
export { firstEvent } from "./declared-events.ts";
export type { InputChange } from "./declared-events.ts";
export { gestureEvents, isEnabled } from "./gestures.ts";
export type { TapGesture } from "./gestures.ts";
export { bellToggleTap, bellToggleValue, checkBoxToggle, checkBoxValue } from "./toggles.ts";
export { textFieldEdit, textFieldSubmit, textFieldText } from "./text-field.ts";
export { pinInputEdit, pinInputValue } from "./pin-input.ts";
export { searchEdit, searchSubmit, searchTap, searchText } from "./search.ts";
export { dropdownMenuSelect, dropdownMenuValue } from "./dropdown-menu.ts";
export type { MenuSelection } from "./dropdown-menu.ts";
export { dropdownMenuTyping, dropdownMenuView } from "./dropdown-menu-view.ts";
export type { DropdownMenuView, DropdownMenuViewEntry } from "./dropdown-menu-view.ts";
export { blockInteraction, changes, holdsValue, inputValueKey, inputValueOf, isInputBlock, respondsTo } from "./input-blocks.ts";
export type { BlockInteraction, InputValue, InteractionOutcome } from "./input-blocks.ts";

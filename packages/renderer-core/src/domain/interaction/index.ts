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
export { bellToggleTap, checkBoxToggle } from "./toggles.ts";
export { textFieldEdit, textFieldSubmit } from "./text-field.ts";
export { pinInputEdit } from "./pin-input.ts";
export { searchEdit, searchSubmit, searchTap } from "./search.ts";
export { dropdownMenuSelect } from "./dropdown-menu.ts";
export type { MenuSelection } from "./dropdown-menu.ts";

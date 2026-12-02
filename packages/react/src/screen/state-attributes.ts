import type { BoxPart } from "@fractalio/renderer-core";

/**
 * The `data-fio-*` attributes that mark press and hover groups and their overlays, styled by
 * `FRACTAL_STYLES` (the composer's Tailwind `group/press`, `group/bar` and `group-active` /
 * `group-hover` classes, which a package cannot depend on).
 *
 * - `data-fio-press`: a pressable frame (an icon_button, text_button or check_box and its tap-target
 *   margin), one press target for the state layers inside it.
 * - `data-fio-state-layer`: a button's state layer, drawn at `opacity: 0` and shown while its press
 *   group is pressed.
 * - `data-fio-bar`: a `search` bar or tappable `list_row` frame, a press and hover group of its own,
 *   so pressing it does not light the state layer of an `icon_button` in one of its slots.
 * - `data-fio-bar-layer="pressed" | "hovered"`: a bar's overlay, shown while the bar is pressed or,
 *   where the device hovers, hovered.
 * - `data-fio-blueprint`: a block frame in the blueprint appearance, outlined without taking space.
 */
export type StateAttributes = {
  readonly "data-fio-press"?: "";
  readonly "data-fio-state-layer"?: "";
  readonly "data-fio-bar"?: "";
  readonly "data-fio-bar-layer"?: "pressed" | "hovered";
  readonly "data-fio-blueprint"?: "";
};

const NONE: StateAttributes = {};

/** The marks of a box inside a block: a bar overlay, a state layer, or a nested pressable frame. */
export function partStateAttributes(part: BoxPart): StateAttributes {
  if (part.barLayer !== undefined) return { "data-fio-bar-layer": part.barLayer };
  if (part.stateLayer === true) return { "data-fio-state-layer": "" };
  return part.pressable === true ? { "data-fio-press": "" } : NONE;
}

/** The marks of a block's frame: its press (or bar) group, and the blueprint outline. */
export function frameStateAttributes(part: BoxPart, blueprint: boolean): StateAttributes {
  const group: StateAttributes = part.pressable !== true ? NONE : part.searchBar === true ? { "data-fio-bar": "" } : { "data-fio-press": "" };
  return blueprint ? { ...group, "data-fio-blueprint": "" } : group;
}

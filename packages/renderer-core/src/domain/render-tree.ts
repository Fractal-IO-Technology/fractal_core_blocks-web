import type { Properties } from "csstype";

/**
 * The render tree of a block: the element tree the iOS runtime builds for it
 * (fractal_core_blocks-ios, JSON-CONTRACT.md), as plain data. A host (the React package) turns it
 * into elements.
 *
 * SwiftUI layout is mapped onto flexbox. Each block knows whether it is greedy
 * ("fills") on each axis, like a SwiftUI view with `maxWidth: .infinity`; its
 * parent decides how that becomes CSS through the `RenderContext` it offers:
 *
 * - `axis: "v"`: a vertical stack (or a centered frame). Height fill grows the
 *   block (`flex: 1`), width fill makes it full width.
 * - `axis: "h"`: a horizontal stack. Width fill grows the block, height fill
 *   stretches it.
 * - `hugW` / `hugH`: the width / height proposed to the subtree is unbounded
 *   (a scroll view along that axis, a list row, `.fixedSize()`, and the main
 *   axis a `row` / `column` gives every non-flex child, Flutter `RenderFlex`),
 *   so fill on that axis is ignored, as Flutter sizes a child to its natural
 *   size there. Stacks and wrappers pass it on to their children.
 *
 * The parts carry the fields every block uses; a block that needs more adds them when it moves here.
 */

/** CSS declarations in React's camelCase form, a number being pixels where CSS takes a length. */
export type Style = Properties<string | number>;

export type Axis = "v" | "h";
export type ListStyle = "plain" | "grouped" | "inset_grouped" | "sidebar";

export interface RenderContext {
  readonly axis: Axis;
  readonly hugW?: boolean;
  readonly hugH?: boolean;
  /** The `list_style` of the enclosing `list`, read by `list_section` (S31: absent = `plain`). */
  readonly list?: ListStyle;
  /** The enclosing `list`'s `separator` (S30 D9), read by `list_section` for the rows of its group. */
  readonly listSeparator?: Readonly<Record<string, unknown>>;
  /**
   * Set by a `list` / `list_section` on an unbounded cross axis (S30 D7) on each item, never passed
   * on: the block keeps its natural cross length as a minimum and is stretched to the parent's cross
   * extent, so every item is as long as the largest (Flutter throws there; the `grid` precedent).
   */
  readonly stretchCross?: true;
  /**
   * Maximum width / height the parent gives the block, never passed on (a `list_row` leading /
   * trailing is at most 56 tall, S32; a `*_dimension` slot box, D14): applied as `max-width` /
   * `max-height` on the block, its minimum clamped to it (Flutter `BoxConstraints.enforce`).
   */
  readonly capW?: number | string;
  readonly capH?: number | string;
  /**
   * The defaults a `list_row` gives the block in one of its slots (S32 D19, Flutter
   * `DefaultTextStyle` / `IconTheme`), never passed on: a `text` takes `text` for each style field
   * it leaves out; an `icon` / `icon_button` without a `color` takes `icon`.
   */
  readonly slotDefaults?: SlotDefaults;
  /**
   * `tightW` / `tightH`: the parent passes tight constraints on that axis (Flutter), so the block
   * fills the parent's content box there whatever its own size. A `container` without
   * `alignment_geometry` sets them for a tight axis, its own or one it receives; a `padding` passes
   * them on to its child (Flutter `BoxConstraints.deflate` keeps tight constraints tight); a `row` /
   * `column` with `alignment: stretch` sets the cross one on its children when that axis is bounded.
   */
  readonly tightW?: boolean;
  readonly tightH?: boolean;
  /**
   * `flexChild`: the block is a direct child of a `row` / `column` (a Flutter `Flex`), set by their
   * slots and never passed on. Only `expanded`, `flexible` and `spacer` read it: outside a Flex they
   * are transparent (Flutter `ParentDataWidget`).
   */
  readonly flexChild?: boolean;
  /**
   * Set by a row / column with a bounded main axis that holds a loose `flexible` packing to its
   * child (Flutter `RenderFlex` packs the following children right after it), on its direct children
   * only, never passed on. `flexShare`: every non-flex child has a known main-axis length, so a flex
   * child's share is this fixed CSS length. `flexPacked`: the only flex child, loose; it takes at
   * most the space its siblings leave. `rigid`: set by every row / column on each non-flex child,
   * which never shrinks on the main axis (Flutter lays it out unbounded there, so an overflow runs
   * past the end).
   */
  readonly flexShare?: string;
  readonly flexPacked?: boolean;
  readonly rigid?: boolean;
  /**
   * Set by a `row` with `alignment: baseline` on each direct child that has no text baseline, never
   * passed on: Flutter `RenderFlex` places it at cross position 0 and leaves it out of the baseline
   * alignment, where CSS would synthesize a baseline from its bottom edge.
   */
  readonly noBaseline?: boolean;
  /**
   * What an `avatar_group` gives each avatar in its slots (contract 2.5), never passed on: the group's
   * `control_size` replaces the avatar's own `control_size` and `size`, and `ring` (a CSS color) is
   * the 1.5 point ring drawn just outside the avatar's frame, so the avatars that overlap are told apart.
   */
  readonly avatarGroup?: AvatarGroupSlot;
}

/** See `RenderContext.avatarGroup`. */
export interface AvatarGroupSlot {
  readonly size: "xs" | "sm" | "md";
  readonly ring: string;
}

/** See `RenderContext.slotDefaults`. */
export interface SlotDefaults {
  /** Contract text style fields (`font_size`, `font_weight`, `letter_spacing`, `height`, `foreground_color`). */
  readonly text: Readonly<Record<string, unknown>>;
  /** A contract color; absent = an `icon` / `icon_button` keeps its own default (`alert_banner`, S33 D5). */
  readonly icon?: Readonly<Record<string, unknown>>;
}

/** Whether a block is greedy on each axis. */
export interface Fill {
  readonly w: boolean;
  readonly h: boolean;
}

/** The context a screen's root block is laid out in. */
export const ROOT_CONTEXT: RenderContext = { axis: "v" };

/** A box: a flex container holding other parts. */
export interface BoxPart {
  readonly kind: "box";
  readonly style: Style;
  readonly children: readonly RenderPart[];
  /** A shadow layer under an `icon` glyph (Flutter `Icon.shadows`): paint only, so a blueprint drops it. */
  readonly glyphShadow?: true;
  /** An `image` color layer (Flutter `Image.color` + `colorBlendMode`): paint only, so a blueprint drops it. */
  readonly imageTint?: true;
  /**
   * An `avatar`'s content layer with a picture: its first `image` child replaces the children before
   * it (the initials or the glyph) once it has loaded, so one content shows. A renderer without a
   * load state draws all of them, the picture over the rest. A failed picture keeps the rest.
   */
  readonly pictureHost?: true;
  /**
   * A button's state layer (Flutter `ButtonStyle.overlayColor`, pressed): drawn transparent
   * (`opacity: 0`) and shown only while the enclosing `pressable` box is pressed. Paint only, so a
   * blueprint drops it.
   */
  readonly stateLayer?: true;
  /** The whole box is one press target (a button or check box frame, its tap-target margin included). */
  readonly pressable?: true;
  /**
   * `single_child_scroll` / `grid` / `list` `keyboard_dismiss_behavior: on_drag` (Flutter
   * `ScrollViewKeyboardDismissBehavior.onDrag`): a drag on this box should blur the focused field.
   * A marker for a host that has a keyboard.
   */
  readonly keyboardDismiss?: "on_drag";
  /**
   * A press and hover group of its own for its `barLayer`s (a `search` frame, S27 D7; a `list_row`
   * with an `on_tap`, S32 D17), apart from the press group of an `icon_button` in one of its slots,
   * whose state layer keeps its own.
   */
  readonly searchBar?: true;
  /**
   * A `search` or `list_row` overlay (Flutter `overlayColor` / `highlightColor` on the `InkWell`,
   * clipped to the shape): drawn transparent (`opacity: 0`) and shown while the enclosing `searchBar`
   * group is pressed (`pressed`) or, on web only, hovered (`hovered`). Also a `stateLayer`, so a
   * blueprint drops it.
   */
  readonly barLayer?: "pressed" | "hovered";
  /** The box's tooltip (Flutter `IconButton.tooltip`), drawn as the element's `title`. */
  readonly title?: string;
  /** The box's accessibility role: a button, a check box, a search bar, a switch, a progress bar, an image (an `avatar`) or a group (an `avatar_group`) frame. */
  readonly role?: "button" | "checkbox" | "searchbox" | "switch" | "progressbar" | "img" | "group";
  /** The box and everything in it are hidden from assistive technology (`aria-hidden`): an avatar's initials, glyph and indicators. */
  readonly ariaHidden?: true;
  /**
   * With `role: "progressbar"` (a `stat_progress_track` bar, S34 D10): `aria-valuemin` / `aria-valuemax`
   * (0 / 100), `aria-valuenow` (the clamped value × 100, rounded) and `aria-valuetext`
   * (`semantics_value`, else that number without a percent sign).
   */
  readonly ariaValue?: { readonly min: number; readonly max: number; readonly now: number; readonly text: string };
  /** With `role: "searchbox"`: a read-only bar (`is_editable` false, Flutter `readOnly`): `aria-readonly`. */
  readonly ariaReadonly?: true;
  /** With `role`: the control is disabled (`aria-disabled`). */
  readonly ariaDisabled?: true;
  /** With `role: "checkbox"` or `"switch"`: its state (Flutter `checked`, `mixed` for a tristate null value; a switch is never mixed). */
  readonly ariaChecked?: "true" | "false" | "mixed";
  /** The accessible name (`aria-label`): a `check_box`'s `semantic_label`, else its `title`; a `bell_toggle`'s `label`, else `off_label`. */
  readonly ariaLabel?: string;
  /**
   * A `dropdown_menu` frame's menu (S26 D1): the panel a host opens under the anchor on a tap, and
   * the trailing slot it shows while open. Not drawn by a static render.
   */
  readonly menu?: DropdownMenuModel;
  /** A `dropdown_menu` menu entry: its `value`, its label and whether it can be selected. */
  readonly menuEntry?: { readonly value: string; readonly label: string; readonly enabled: boolean };
  /**
   * A `pin_input` frame's hidden text field (S25): what a host with a keyboard places over the cells.
   * `inputMode` is the keyboard (`numeric` for `number_pad`, `tel` for `phone_pad`, `decimal` for
   * `decimal_pad`), `maxLength` the `length`, `value` the sanitized prefilled value: an initial value,
   * never a user edit, so it posts no `on_change` / `on_complete`; `enabled` is `config.is_enabled`.
   */
  readonly pinField?: { readonly inputMode: PinInputMode; readonly maxLength: number; readonly value: string; readonly enabled: boolean };
}

/** The `inputmode` of a `pin_input`'s hidden field. */
export type PinInputMode = "numeric" | "tel" | "decimal" | "email" | "url" | "search" | "text";

/** The open state of a `dropdown_menu` (Flutter `MenuAnchor` + `_DropdownMenuDefaultsM3`). */
export interface DropdownMenuModel {
  /** The menu panel, absolutely placed under the anchor inside the frame; its entries carry `menuEntry`. */
  readonly panel: BoxPart;
  /** The trailing slot while the menu is open (`selected_trailing_icon`), absent with `show_trailing_icon: false`. */
  readonly openTrailing?: BoxPart;
  /** The frame's children while the menu is open: the anchor with `openTrailing` in its trailing slot. */
  readonly openChildren: readonly RenderPart[];
  /** With `request_focus_on_tap`: the field takes text input (see `DropdownMenuQuery`). */
  readonly query?: DropdownMenuQuery;
}

/**
 * The text input of a `dropdown_menu` whose field can take focus (`request_focus_on_tap`, Flutter
 * `requestFocusOnTap`): the field's starting `text` (the selected label), and whether typing filters
 * the entries (`enable_filter`) and highlights the first match (`enable_search`).
 */
export interface DropdownMenuQuery {
  readonly text: string;
  readonly filter: boolean;
  readonly search: boolean;
}

/** A line of text made of runs. */
export interface TextPart {
  readonly kind: "text";
  readonly style: Style;
  /** Text runs; a run's style is added to the part's style. */
  readonly runs: readonly { readonly text: string; readonly style?: Style }[];
  /**
   * An editable line (a `dropdown_menu` with `request_focus_on_tap`): drawn as a text input in the
   * part's style, starting with `value`, showing `placeholder` (the label or hint the line draws)
   * while empty, disabled unless `enabled`. The runs are what the static line draws.
   */
  readonly input?: { readonly value: string; readonly placeholder: string; readonly enabled: boolean };
  /**
   * The text field of an editable, enabled `search` (S27): what a host with a keyboard draws instead
   * of the static line. `value` is the bar's `text`, `placeholder` the hint; `inputMode` follows
   * `keyboard_type` (default `text`), `enterKeyHint` follows `submit_label` (default `done`),
   * `autoCapitalize` follows `text_capitalization` (default `none`), `autoFocus` is `auto_focus`.
   */
  readonly searchInput?: SearchInput;
}

/** The keyboard of a `search` field (see `TextPart.searchInput`). */
export interface SearchInput {
  readonly value: string;
  readonly placeholder: string;
  readonly inputMode: PinInputMode;
  readonly enterKeyHint: "done" | "go" | "send" | "search" | "next" | "enter";
  readonly autoCapitalize: "none" | "sentences" | "words" | "characters";
  readonly autoFocus: boolean;
}

/**
 * A picture of an `image` block (Flutter `paintImage`), drawn as an `<img>` placed by its style
 * (`object-fit`, `object-position`), or with `background` as a box painting it as a CSS background
 * (`repeat`). Absolutely placed inside its layer, so it never sizes the block: the web layout does
 * not depend on the picture loading. `label` (Flutter `Image.semanticLabel`) is its `alt` text;
 * `hidden` (`exclude_from_semantics`, or a copy: a mirror, a color layer) hides it from assistive
 * technology.
 */
export interface ImagePart {
  readonly kind: "image";
  readonly style: Style;
  readonly src: string;
  readonly label?: string;
  readonly hidden?: true;
  readonly background?: true;
  /** A picture that fails to load is not drawn at all, so no platform broken-image mark shows (an `avatar`'s picture and badge). */
  readonly dropOnError?: true;
  /** Flutter `scale` other than 1: the picture's intrinsic size is its pixels divided by it (a density descriptor). */
  readonly scale?: number;
}

/**
 * An SF Symbol, drawn as a glyph box of `size` points. An empty or unknown `name` keeps the box and
 * draws nothing. `label` (Flutter `Icon.semanticLabel`) names the glyph for assistive technology
 * (role img); without it the glyph is hidden from it.
 */
export interface IconPart {
  readonly kind: "icon";
  readonly name: string;
  readonly size: number;
  readonly color: string;
  readonly weight: number;
  readonly rotation: number;
  readonly label?: string;
  /** The name to draw when the icon provider does not know `name` (an `avatar`'s `person`). */
  readonly fallback?: string;
  /** The glyph's fill (the `avatar` verified seal): paint only, so a blueprint drops it. */
  readonly fill?: string;
}

/** Where a nested block is rendered, and the context it is laid out in. */
export interface SlotPart {
  readonly kind: "slot";
  /** The data key that holds the nested block (`child`, `children`, `leading`, ...). */
  readonly key: string;
  /** The block's position when `key` holds a list. */
  readonly index?: number;
  readonly context: RenderContext;
}

export type RenderPart = BoxPart | TextPart | ImagePart | IconPart | SlotPart;

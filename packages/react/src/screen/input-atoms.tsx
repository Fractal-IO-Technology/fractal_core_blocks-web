import type { CSSProperties, KeyboardEvent, ReactElement } from "react";
import type { SearchInput } from "@fractalio/renderer-core";

/**
 * The editable atoms an interactive screen draws in place of a static line: controlled inputs that
 * show the value the block holds and hand each edit, and the submit key, to their callbacks. The
 * block's new state comes back as a new value, so they hold no state of their own.
 */

/** What an editable atom reports: each edit of its text, and the keyboard's submit key. */
export interface EditCallbacks {
  readonly onEdit: (text: string) => void;
  readonly onSubmit: () => void;
}

/** An editable text line: no input chrome, so the part's own style draws it as the static line. */
export const EDITABLE_LINE_RESET: CSSProperties = {
  margin: 0,
  padding: 0,
  border: 0,
  outline: "none",
  background: "transparent",
  font: "inherit",
  color: "inherit",
};

/** Calls `onSubmit` on the Enter key. */
function submitOnEnter(onSubmit: () => void): (event: KeyboardEvent<HTMLInputElement>) => void {
  return (event) => {
    if (event.key === "Enter") onSubmit();
  };
}

/**
 * The text field of an editable, enabled `search` bar (S27), drawn in the line's style with the
 * bar's keyboard (`inputmode`, `enterkeyhint`, `autocapitalize`) and `auto_focus`.
 */
export function SearchField({ field, style, onEdit, onSubmit }: { readonly field: SearchInput; readonly style: CSSProperties } & EditCallbacks): ReactElement {
  return (
    <input
      type="text"
      aria-label={field.placeholder || "Search"}
      autoComplete="off"
      value={field.value}
      placeholder={field.placeholder}
      inputMode={field.inputMode}
      enterKeyHint={field.enterKeyHint}
      autoCapitalize={field.autoCapitalize}
      autoFocus={field.autoFocus}
      onChange={(event) => onEdit(event.currentTarget.value)}
      onKeyDown={submitOnEnter(onSubmit)}
      style={{ ...EDITABLE_LINE_RESET, ...style }}
    />
  );
}

/** What a `text_field`'s input needs from the block: its text, name and state. */
export interface TextFieldInputModel {
  readonly value: string;
  /** The accessible name: the field's label, else its hint. */
  readonly label: string;
  /** `config.is_password`: the browser masks it too. */
  readonly password: boolean;
  readonly enabled: boolean;
  readonly readOnly: boolean;
}

/**
 * A `text_field`'s input: one transparent field over the whole frame (`position: relative`), like a
 * `pin_input`'s, so the field keeps drawing its text, label and decoration from the core's model
 * while the browser takes the typing. Web deviation: the caret and the selection are not drawn.
 */
export function TextFieldInput({ field, onEdit, onSubmit }: { readonly field: TextFieldInputModel } & EditCallbacks): ReactElement {
  return (
    <input
      type={field.password ? "password" : "text"}
      aria-label={field.label}
      autoComplete="off"
      value={field.value}
      readOnly={field.readOnly}
      disabled={!field.enabled}
      onChange={(event) => onEdit(event.currentTarget.value)}
      onKeyDown={submitOnEnter(onSubmit)}
      style={OVERLAY_FIELD_STYLE}
    />
  );
}

/** A field over its whole frame, out of the flow and invisible (the `pin_input` field's style). */
export const OVERLAY_FIELD_STYLE: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  margin: 0,
  padding: 0,
  border: 0,
  opacity: 0,
  color: "transparent",
  background: "transparent",
  caretColor: "transparent",
  // 16 keeps mobile browsers from zooming into the field on focus.
  fontSize: 16,
};

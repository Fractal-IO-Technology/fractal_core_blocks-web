import type { CSSProperties, ReactElement, ReactNode } from "react";
import type { BoxPart, IconPart, ImagePart, TextPart } from "@fractalio/renderer-core";
import type { IconProvider } from "../icon-provider.ts";
import { partStateAttributes } from "./state-attributes.ts";

/**
 * The presentational atoms: one component per render tree part kind, each drawing the markup the
 * Fractal composer's `Wireframe` draws for that part, without its editor concerns. Pure functions of
 * their props; a box takes its children already drawn (`PartView` draws them, Composite).
 */

/** A box part: a `div` with the part's style, tooltip, role, aria state and press / hover marks. */
export function BoxAtom({ part, children }: { readonly part: BoxPart; readonly children?: ReactNode }): ReactElement {
  return (
    <div
      style={part.style}
      title={part.title}
      role={part.role}
      aria-disabled={part.ariaDisabled}
      aria-checked={part.ariaChecked}
      aria-label={part.ariaLabel}
      // A stat_progress_track bar (S34 D10): range 0–100, the clamped value, its value text.
      aria-valuemin={part.ariaValue?.min}
      aria-valuemax={part.ariaValue?.max}
      aria-valuenow={part.ariaValue?.now}
      aria-valuetext={part.ariaValue?.text}
      {...partStateAttributes(part)}
    >
      {children}
    </div>
  );
}

/** An editable text line: no input chrome, so the part's own style draws it as the static line. */
const EDITABLE_LINE_RESET: CSSProperties = {
  margin: 0,
  padding: 0,
  border: 0,
  outline: "none",
  background: "transparent",
  font: "inherit",
  color: "inherit",
};

/**
 * A text part: a `span` of its runs (one plain run as the span's text, else a `span` per run). An
 * editable line (a `dropdown_menu` with `request_focus_on_tap`) is an uncontrolled, chrome-less
 * input starting with its value, marked `data-fio-menu-query` for the menu that reads its typing.
 * A `search` field's typing is not drawn: the bar shows its static line.
 */
export function TextAtom({ part }: { readonly part: TextPart }): ReactElement {
  if (part.input !== undefined) {
    return (
      <input
        type="text"
        data-fio-menu-query=""
        aria-label={part.input.placeholder || "Search the menu"}
        autoComplete="off"
        defaultValue={part.input.value}
        placeholder={part.input.placeholder}
        disabled={!part.input.enabled}
        style={{ ...EDITABLE_LINE_RESET, ...part.style }}
      />
    );
  }
  const [only] = part.runs;
  return (
    <span style={part.style}>
      {part.runs.length === 1 && only !== undefined && only.style === undefined
        ? only.text
        : part.runs.map((run, index) => (
            <span key={index} style={run.style}>
              {run.text}
            </span>
          ))}
    </span>
  );
}

/**
 * An image part: an `img` placed by its style, named by its label (`alt`) unless hidden. A repeated
 * picture is a CSS background box instead, `role="img"` with its label, else hidden.
 */
export function ImageAtom({ part }: { readonly part: ImagePart }): ReactElement {
  if (part.background === true) {
    return part.hidden !== true && part.label !== undefined ? <div role="img" aria-label={part.label} style={part.style} /> : <div aria-hidden style={part.style} />;
  }
  return (
    <img
      src={part.src}
      srcSet={part.scale === undefined ? undefined : `${part.src} ${part.scale}x`}
      alt={part.hidden === true ? "" : (part.label ?? "")}
      aria-hidden={part.hidden === true ? true : undefined}
      referrerPolicy="no-referrer"
      draggable={false}
      style={part.style}
    />
  );
}

/** An icon part, drawn by the screen's icon provider with the part's fields. */
export function IconAtom({ part, icons: Icon }: { readonly part: IconPart; readonly icons: IconProvider }): ReactElement {
  const { name, size, color, weight, rotation, label } = part;
  return <Icon name={name} size={size} color={color} weight={weight} rotation={rotation} {...(label === undefined ? {} : { label })} />;
}

/** A `pin_input`'s hidden field: over the whole frame (`position: relative`), out of the flow, invisible. */
const PIN_FIELD_STYLE: CSSProperties = {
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

/**
 * A `pin_input` frame's hidden field (S25): one transparent input over the cells, with the keyboard
 * (`inputmode`) and the prefilled value. Read-only: typing into it is not drawn yet.
 */
export function PinField({ field }: { readonly field: NonNullable<BoxPart["pinField"]> }): ReactElement {
  return (
    <input
      type="text"
      aria-label="PIN code"
      autoComplete="one-time-code"
      inputMode={field.inputMode}
      value={field.value}
      readOnly
      disabled={!field.enabled}
      style={PIN_FIELD_STYLE}
    />
  );
}

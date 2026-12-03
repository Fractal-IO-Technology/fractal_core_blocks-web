import { useState } from "react";
import type { ReactElement, ReactNode } from "react";
import type { BoxPart, IconPart, ImagePart, TextPart } from "@fractalio/renderer-core";
import type { IconProvider } from "../icon-provider.ts";
import { EDITABLE_LINE_RESET, OVERLAY_FIELD_STYLE } from "./input-atoms.tsx";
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
      aria-hidden={part.ariaHidden}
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

/**
 * A text part: a `span` of its runs (one plain run as the span's text, else a `span` per run). An
 * editable line (a `dropdown_menu` with `request_focus_on_tap`) is an uncontrolled, chrome-less
 * input starting with its value, marked `data-fio-menu-query` for the menu that reads its typing.
 * A `search` bar draws its static line here; an interactive screen draws its `SearchField` instead.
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
 * picture is a CSS background box instead, `role="img"` with its label, else hidden. `onLoad` and
 * `onError` report whether the picture is there (an avatar's picture host).
 */
export function ImageAtom({ part, onLoad, onError }: { readonly part: ImagePart; readonly onLoad?: () => void; readonly onError?: () => void }): ReactElement | null {
  // The `src` that failed: a part with `dropOnError` draws nothing for it, a new `src` tries again.
  const [failed, setFailed] = useState<string | undefined>(undefined);
  if (part.dropOnError === true && failed === part.src) return null;
  const fail = (): void => {
    if (part.dropOnError === true) setFailed(part.src);
    onError?.();
  };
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
      onLoad={onLoad}
      onError={fail}
      // A picture the browser finished before the markup was hydrated (a server-rendered page) sends
      // no event: a complete one with pixels has loaded, a complete one without has failed.
      ref={
        onLoad === undefined && part.dropOnError !== true
          ? undefined
          : (img) => {
              if (img === null || !img.complete) return;
              if (img.naturalWidth > 0) onLoad?.();
              else fail();
            }
      }
      style={part.style}
    />
  );
}

/** An icon part, drawn by the screen's icon provider with the part's fields. */
export function IconAtom({ part, icons: Icon }: { readonly part: IconPart; readonly icons: IconProvider }): ReactElement {
  const { name, size, color, weight, rotation, label, fallback, fill } = part;
  return <Icon name={name} size={size} color={color} weight={weight} rotation={rotation} {...(label === undefined ? {} : { label })} {...(fallback === undefined ? {} : { fallback })} {...(fill === undefined ? {} : { fill })} />;
}

/**
 * A `pin_input` frame's hidden field (S25): one transparent input over the cells (the frame is
 * `position: relative`), with the keyboard (`inputmode`) and the value. Read-only unless `onEdit`
 * takes the typing (`FractalActionScreen`); the block's new value comes back as `field.value`.
 */
export function PinField({ field, onEdit }: { readonly field: NonNullable<BoxPart["pinField"]>; readonly onEdit?: (text: string) => void }): ReactElement {
  return (
    <input
      type="text"
      aria-label="PIN code"
      autoComplete="one-time-code"
      inputMode={field.inputMode}
      value={field.value}
      readOnly={onEdit === undefined}
      disabled={!field.enabled}
      onChange={onEdit === undefined ? undefined : (event) => onEdit(event.currentTarget.value)}
      style={OVERLAY_FIELD_STYLE}
    />
  );
}

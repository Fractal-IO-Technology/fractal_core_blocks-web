"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, MouseEvent, ReactElement, ReactNode } from "react";
import { dropdownMenuTyping } from "@fractalio/renderer-core";
import type { DropdownMenuView } from "@fractalio/renderer-core";
import type { BlockFrameInfo, BlockFrameProps, RenderBlockFrame } from "../screen/block-frame.tsx";

/** The selector of a `dropdown_menu` field's editable line (`TextAtom`). */
const QUERY_INPUT = "input[data-fio-menu-query]";

export interface DropdownMenuFrameProps {
  /** The block's frame, as `BlockView` describes it. */
  readonly info: BlockFrameInfo;
  /** The menu of the block's part (`dropdownMenuView`). */
  readonly view: DropdownMenuView;
  /** The frame drawn while the menu is closed. */
  readonly closed: readonly ReactNode[];
  /** Draws the frame element (the screen's `renderBlockFrame`). */
  readonly frame: RenderBlockFrame;
  /** `is_enabled: false`: a tap never opens the menu. */
  readonly disabled: boolean;
  /** The user picked the enabled entry whose `value` is `value`. */
  readonly onSelect: (value: string) => void;
}

/**
 * A `dropdown_menu` that opens (S26 D1, Flutter `MenuAnchor`; the Fractal composer's
 * `DropdownMenuPopover`): a tap on the field opens the panel under it and swaps in the open trailing
 * icon; a press outside, Escape or picking an entry closes it. Picking an enabled entry calls
 * `onSelect`; a disabled entry keeps the menu open. With a `query` the field's line takes text:
 * typing opens the menu and filters or highlights the entries (`dropdownMenuTyping`), and posts
 * nothing. Taps inside never reach the blocks around it.
 */
export function DropdownMenuFrame({ info, view, closed, frame, disabled, onSelect }: DropdownMenuFrameProps): ReactNode {
  const [isOpen, setOpen] = useState(false);
  const [text, setText] = useState(view.query?.text ?? "");
  const [typed, setTyped] = useState(false);
  const element = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent): void => {
      if (element.current !== null && event.target instanceof Node && !element.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const select = (entry: DropdownMenuView["entries"][number]): void => {
    onSelect(entry.value);
    const field = element.current?.querySelector<HTMLInputElement>(QUERY_INPUT);
    if (field) field.value = entry.label;
    setText(entry.label);
    setTyped(false);
    setOpen(false);
  };

  const props: BlockFrameProps = {
    ...info.props,
    "aria-expanded": isOpen,
    onClick: (event: MouseEvent<HTMLElement>) => {
      event.stopPropagation();
      element.current = event.currentTarget;
      if (disabled) return;
      setTyped(false);
      setOpen((open) => !open);
    },
    // Typing in the field's line bubbles here: it filters, it never selects.
    onChange: (event: FormEvent<HTMLElement>) => {
      const target = event.target;
      if (view.query === undefined || disabled || !(target instanceof HTMLInputElement) || !target.matches(QUERY_INPUT)) return;
      element.current = event.currentTarget;
      setText(target.value);
      setTyped(true);
      setOpen(true);
    },
  };

  const shown = dropdownMenuTyping(view.query, view.entries, text, typed);
  const children = isOpen
    ? [
        ...info.renderParts(view.open),
        <div key="menu" role="listbox" style={view.panel}>
          {shown.map((entry, index) => (
            <MenuEntry key={`${index}-${entry.value}`} entry={entry} content={info.renderParts(entry.children)} onPick={() => select(entry)} />
          ))}
        </div>,
      ]
    : closed;
  return frame({ ...info, props }, children);
}

/** One entry of an open menu: an option that selects itself when enabled. */
function MenuEntry({ entry, content, onPick }: { readonly entry: DropdownMenuView["entries"][number]; readonly content: ReactNode; readonly onPick: () => void }): ReactElement {
  return (
    <div
      role="option"
      aria-selected={false}
      aria-disabled={entry.enabled ? undefined : true}
      style={entry.style}
      onClick={(event) => {
        event.stopPropagation();
        if (entry.enabled) onPick();
      }}
    >
      {content}
    </div>
  );
}

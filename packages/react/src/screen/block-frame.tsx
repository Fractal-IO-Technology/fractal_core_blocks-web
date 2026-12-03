import type { CSSProperties, FormEvent, MouseEvent, PointerEvent, ReactNode } from "react";
import type { BoxPart, PreviewAppearance, RenderPart } from "@fractalio/renderer-core";
import type { BlockPath } from "./block-path.ts";
import type { StateAttributes } from "./state-attributes.ts";

/**
 * The event handlers of an interactive frame (`FractalActionScreen`): its gestures, and a
 * `dropdown_menu`'s typing. `FractalScreen` draws none.
 */
export interface FrameHandlers {
  readonly onClick?: (event: MouseEvent<HTMLElement>) => void;
  readonly onDoubleClick?: (event: MouseEvent<HTMLElement>) => void;
  readonly onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerUp?: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerLeave?: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerCancel?: (event: PointerEvent<HTMLElement>) => void;
  readonly onChange?: (event: FormEvent<HTMLElement>) => void;
}

/** The props of a block's outer element (its frame), as `FractalScreen` draws it. */
export type BlockFrameProps = StateAttributes &
  FrameHandlers & {
  readonly style: CSSProperties;
  /** The part's tooltip; in the blueprint, the block's type and id (`text · title`). */
  readonly title: string | undefined;
  /** Button, check box, search bar, switch, image (an `avatar`) or group (an `avatar_group`) semantics of the frame (a progress bar role stays on its bar). */
  readonly role: "button" | "checkbox" | "searchbox" | "switch" | "img" | "group" | undefined;
  readonly "aria-disabled": true | undefined;
  readonly "aria-checked": "true" | "false" | "mixed" | undefined;
  readonly "aria-label": string | undefined;
  readonly "aria-readonly": true | undefined;
  /** A `dropdown_menu` frame (rendered appearance): a button that opens a list box, closed unless `FractalActionScreen` opened it. */
  readonly "aria-haspopup"?: "listbox";
  readonly "aria-expanded"?: boolean;
  };

/** What a frame decorator learns about the block whose frame it draws. */
export interface BlockFrameInfo {
  /** `formatBlockPath(path)`: `root`, `children.0.child`, ...; stable, usable as a React key. */
  readonly key: string;
  readonly type: string;
  /** The block's `data.id`, when it is a string. */
  readonly id: string | undefined;
  readonly path: BlockPath;
  /** The block JSON. */
  readonly block: unknown;
  /** The block's part as drawn: the core's render model, blueprinted in the blueprint appearance. */
  readonly part: BoxPart;
  readonly appearance: PreviewAppearance;
  /** The frame element's props; spread them on the element the decorator draws as the frame. */
  readonly props: BlockFrameProps;
  /** Draws other parts of this block (a `dropdown_menu`'s open state), slots resolved in its tree. */
  readonly renderParts: (parts: readonly RenderPart[]) => ReactNode[];
}

/**
 * Draws a block's frame around its drawn `children` (its parts, plus a `pin_input`'s field). The
 * decorator owns the frame element, so a host can draw it with its own element, class names and
 * handlers (an editor's selection, drop targets or type labels) without adding a wrapper that would
 * change the layout.
 */
export type RenderBlockFrame = (info: BlockFrameInfo, children: ReactNode) => ReactNode;

/** The frame `FractalScreen` draws without a decorator: a `div` with the frame props. */
export const defaultBlockFrame: RenderBlockFrame = (info, children) => (
  <div {...info.props}>
    {children}
  </div>
);

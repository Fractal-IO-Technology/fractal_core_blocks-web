import type { ReactNode } from "react";
import type { BlockFrameInfo } from "./block-frame.tsx";
import type { BlockPath } from "./block-path.ts";

/**
 * What makes a drawn screen interactive (a port the presentational screen calls and
 * `FractalActionScreen` implements). Without one, every block draws its static state, so
 * `FractalScreen` stays hook-free and its markup does not change.
 */
export interface ScreenInteraction {
  /**
   * Draws a block's frame around its drawn `children`, interactive: the block's gestures, a
   * `dropdown_menu`'s menu, a `text_field`'s input.
   */
  frame(info: BlockFrameInfo, children: ReactNode[]): ReactNode;
  /** The user changed the text of the input block at `path` to `text`. */
  edit(path: BlockPath, text: string): void;
  /** The user pressed the keyboard's submit key in the input block at `path`. */
  submit(path: BlockPath): void;
}

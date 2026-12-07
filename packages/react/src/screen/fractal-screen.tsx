import type { ReactNode } from "react";
import { ROOT_CONTEXT, defaultRegistry } from "@fractalio/renderer-core";
import type { BlockRegistry, PreviewAppearance } from "@fractalio/renderer-core";
import type { IconProvider } from "../icon-provider.ts";
import { LucideIcons } from "../icons/lucide.tsx";
import { defaultBlockFrame } from "./block-frame.tsx";
import type { RenderBlockFrame } from "./block-frame.tsx";
import { BlockView } from "./block-view.tsx";

export interface FractalScreenProps {
  /** The screen's root block JSON (`{ type, data }`), such as a conformance screen's `data`. */
  readonly block: unknown;
  /** The renderers to draw blocks with; default `defaultRegistry` (the 29 contract block types). */
  readonly registry?: BlockRegistry;
  /**
   * `render` (default) paints the screen as mobile draws it; `blueprint` keeps the same layout and
   * draws only its structure. Draw a blueprint inside `blueprintScreenStyle(...)`.
   */
  readonly appearance?: PreviewAppearance;
  /** Draws the glyphs (`icon` parts); default `LucideIcons`. */
  readonly icons?: IconProvider;
  /**
   * Draws each block's frame around its drawn parts; default a `div` with `info.props`. An editor
   * uses it to add selection, hover, drop targets or type labels to every block.
   */
  readonly renderBlockFrame?: RenderBlockFrame;
}

/**
 * A Fractal screen, drawn from its root block JSON with the layout the mobile runtime builds
 * (`@fractalio/renderer-core`). Presentational and hook-free: the same props always draw the same
 * markup, on the server and in the browser. Draw it inside the screen's frame style, and include
 * `FRACTAL_STYLES` once for the press, hover and blueprint marks.
 */
export function FractalScreen({ block, registry = defaultRegistry, appearance = "render", icons = LucideIcons, renderBlockFrame = defaultBlockFrame }: FractalScreenProps): ReactNode {
  return <BlockView block={block} path={[]} context={ROOT_CONTEXT} settings={{ registry, appearance, icons, renderBlockFrame }} />;
}

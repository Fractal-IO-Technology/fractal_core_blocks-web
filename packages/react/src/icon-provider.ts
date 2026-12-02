import type { IconPart } from "@fractalio/renderer-core";
import type { ComponentType } from "react";

/** What an icon component receives: a render tree `icon` part without its `kind`. */
export type IconProps = Omit<IconPart, "kind">;

/**
 * The port that draws a glyph (an `icon` part) by its contract `system_name`. `FractalScreen` takes
 * one; the default draws Lucide icons (`LucideIcons`).
 */
export type IconProvider = ComponentType<IconProps>;

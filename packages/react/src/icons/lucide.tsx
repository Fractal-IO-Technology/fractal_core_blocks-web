import { createElement, type CSSProperties, type ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import type { IconProps } from "../icon-provider.ts";
import { LUCIDE_SYMBOLS } from "./lucide-names.ts";

/**
 * Looks a symbol name up as given, then without the `.fill` variant, then without trailing
 * qualifiers (`chevron.right.circle` → `chevron.right`).
 */
function lookup(name: string): LucideIcon | undefined {
  const plain = name.replace(/\.fill\b/g, "");
  for (let candidate = plain; candidate !== ""; candidate = candidate.slice(0, Math.max(0, candidate.lastIndexOf(".")))) {
    const icon = LUCIDE_SYMBOLS[candidate];
    if (icon !== undefined) return icon;
  }
  return undefined;
}

/** Stroke width that follows the symbol weight (100 ultra light … 900 black). */
function strokeFor(weight: number): number {
  return Math.round((1 + ((weight - 100) / 800) * 2) * 100) / 100;
}

/**
 * The default `IconProvider`: SF Symbols have no web equivalent, so it draws the closest Lucide glyph
 * at the symbol's point size, color, weight (stroke) and rotation. An empty or unknown name keeps the
 * box and draws nothing, so the layout stays the same, or draws the part's `fallback` glyph. Its markup matches the Fractal composer's
 * preview (`SfSymbol`) for the same props.
 */
export function LucideIcons({ name, size, color, weight, rotation, label, fallback, fill }: IconProps): ReactElement {
  // An empty or unknown name keeps the box and draws nothing (Flutter `Icon` with no glyph), unless
  // the part names a `fallback` for a symbol this map lacks (an `avatar`'s `person`).
  const Icon = name === "" ? undefined : (lookup(name) ?? (fallback === undefined ? undefined : lookup(fallback)));
  const style: CSSProperties = {
    width: size,
    height: size,
    flexShrink: 0,
    color,
    ...(rotation === 0 ? {} : { transform: `rotate(${rotation}deg)` }),
  };
  // Flutter `Icon.semanticLabel`: a labeled icon is an image with that label, an unlabeled one is
  // decorative and hidden from assistive technology.
  const a11y = label === undefined || label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": label };
  if (Icon !== undefined) {
    // The glyph comes from static modules, so `createElement` does not create a component per render.
    return createElement(Icon, { ...a11y, width: size, height: size, strokeWidth: strokeFor(weight), ...(fill === undefined ? {} : { fill }), style });
  }
  return <span {...a11y} style={{ ...style, display: "inline-block" }} />;
}

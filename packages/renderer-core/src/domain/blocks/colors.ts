import { cssColor } from "../style.ts";

/** `value` as a CSS color, else `fallback`: a contract color that is always valid. The helper the blocks with color defaults share. */
export function colorOr(value: unknown, fallback: { readonly color: string }): string {
  return cssColor(value) ?? cssColor(fallback) ?? fallback.color;
}

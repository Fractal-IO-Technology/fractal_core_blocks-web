import { cssColor } from "../style.ts";

/** The Material 3 roles the control blocks read, ported from the Fractal composer's render model (`layout.ts`). */

/** A contract color: `#RRGGBB` plus an optional alpha. */
export type Ink = { readonly color: string; readonly alpha?: number };

/** The light M3 baseline `ColorScheme` roles the button, check box and bar defaults read. */
export const M3 = {
  primary: { color: "#6750A4" },
  onPrimary: { color: "#FFFFFF" },
  secondaryContainer: { color: "#E8DEF8" },
  onSecondaryContainer: { color: "#4A4458" },
  onSurface: { color: "#1D1B20" },
  onSurfaceVariant: { color: "#49454F" },
  surfaceContainerHighest: { color: "#E6E0E9" },
  surfaceContainerLow: { color: "#F7F2FA" },
  outline: { color: "#79747E" },
  inverseSurface: { color: "#322F35" },
  onInverseSurface: { color: "#F5EFF7" },
} as const satisfies Readonly<Record<string, Ink>>;

/** `value` as a contract color when it is one, else `undefined`. */
export function inkOf(value: unknown): Ink | undefined {
  return cssColor(value) === undefined ? undefined : (value as Ink);
}

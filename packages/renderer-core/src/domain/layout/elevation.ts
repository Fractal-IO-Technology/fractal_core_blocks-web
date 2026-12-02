import { cssColor } from "../style.ts";

/**
 * Material elevation and clipping shared by the blocks that cast a shadow (`text_button` now;
 * `card` and `container` when they move), ported from the Fractal composer's render model (`layout.ts`).
 */

/** The `clip_behavior` values that clip (all but `none`). */
export const CLIPS: readonly string[] = ["hard_edge", "anti_alias", "anti_alias_with_save_layer"];

/**
 * The CSS Material 3 elevation levels (key shadow, ambient shadow: y, blur, spread at 30 % and 15 %
 * of the shadow color), from level 1 to 5 for 1, 3, 6, 8 and 12 dp. Web deviation: Flutter draws a
 * physical shadow for any elevation; CSS takes the highest level at or below it (above 0 and below
 * 1 is level 1), so elevations between two levels round down.
 */
const ELEVATION_LEVELS = [
  [12, [4, 4, 0, 8, 12, 6]],
  [8, [2, 3, 0, 6, 10, 4]],
  [6, [1, 3, 0, 4, 8, 3]],
  [3, [1, 2, 0, 2, 6, 2]],
  [0, [1, 2, 0, 1, 3, 1]],
] as const;

/** The M3 level shadow of `elevation` in `color` (default black), `undefined` at 0. */
export function elevationShadowCss(elevation: number, color: unknown): string | undefined {
  if (elevation <= 0) return undefined;
  const [ky, kb, ks, ay, ab, as] = (ELEVATION_LEVELS.find(([dp]) => elevation >= dp) ?? ELEVATION_LEVELS[4])[1];
  const shade = color ?? { color: "#000000" };
  return `0px ${ky}px ${kb}px ${ks}px ${cssColor(shade, 0.3)}, 0px ${ay}px ${ab}px ${as}px ${cssColor(shade, 0.15)}`;
}

/** Flutter `ElevationOverlay` surface tint opacity per elevation (M3), interpolated; 14 % from 12 up. */
const TINT_OPACITIES = [
  [0, 0],
  [1, 0.05],
  [3, 0.08],
  [6, 0.11],
  [8, 0.12],
  [12, 0.14],
] as const;

/** The surface tint's opacity at `elevation`, interpolated between the M3 levels around it. */
export function tintOpacity(elevation: number): number {
  for (let index = 1; index < TINT_OPACITIES.length; index += 1) {
    const [e1, o1] = TINT_OPACITIES[index] ?? TINT_OPACITIES[0];
    if (elevation <= e1) {
      const [e0, o0] = TINT_OPACITIES[index - 1] ?? TINT_OPACITIES[0];
      return o0 + ((Math.max(e0, elevation) - e0) / (e1 - e0)) * (o1 - o0);
    }
  }
  return TINT_OPACITIES[5][1];
}

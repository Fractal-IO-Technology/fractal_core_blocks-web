import type { Data } from "../block-data.ts";
import type { Style } from "../render-tree.ts";
import { num, obj } from "../values.ts";

/**
 * The corners of a block's shape as logical radii (start / end follow the layout direction), ported
 * from the Fractal composer's render model (`cornerRadiiCss`): `rect` rounds by `corner_radius`
 * (else `defaultRadius`), each corner overridden by `corner_radii`; `capsule` by half the shorter
 * side; `circle` keeps 50% for the clip and the shadow.
 */
export function cornerRadiiCss(data: Data, shape: string | undefined, defaultRadius = 0): Style {
  if (shape === "circle" || shape === "capsule") {
    const radius = shape === "circle" ? "50%" : 9999;
    return { borderStartStartRadius: radius, borderStartEndRadius: radius, borderEndStartRadius: radius, borderEndEndRadius: radius };
  }
  const base = Math.max(0, num(data.corner_radius) ?? defaultRadius);
  const radii = obj(data.corner_radii);
  const corner = (key: string) => Math.max(0, num(radii?.[key]) ?? base);
  return {
    borderStartStartRadius: corner("top_start"),
    borderStartEndRadius: corner("top_end"),
    borderEndStartRadius: corner("bottom_start"),
    borderEndEndRadius: corner("bottom_end"),
  };
}

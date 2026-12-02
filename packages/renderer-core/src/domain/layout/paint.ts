import type { Data } from "../block-data.ts";
import type { BoxPart, Style } from "../render-tree.ts";
import { originCss } from "../style.ts";
import { num, obj } from "../values.ts";
import { box } from "./parts.ts";

/**
 * Paint shared by the decorated boxes (`container`, `card` and the blocks that paint as they do),
 * ported from the Fractal composer's render model (`layout.ts`).
 */

/**
 * `transform` composed translate → rotate → scale around `transform_alignment`. Absent, the origin
 * is the physical top left corner in both layout directions (Flutter `Transform` with a null
 * alignment transforms around the box's origin).
 */
export function transformCss(data: Data): Style {
  const transform = obj(data.transform);
  if (transform === undefined) return {};
  const tx = num(transform.translate_x) ?? 0;
  const ty = num(transform.translate_y) ?? 0;
  const rotation = num(transform.rotation_degrees) ?? 0;
  const sx = num(transform.scale_x) ?? 1;
  const sy = num(transform.scale_y) ?? 1;
  const parts: string[] = [];
  if (tx !== 0 || ty !== 0) parts.push(`translate(${tx}px, ${ty}px)`);
  if (rotation !== 0) parts.push(`rotate(${rotation}deg)`);
  if (sx !== 1 || sy !== 1) parts.push(`scale(${sx}, ${sy})`);
  return parts.length === 0 ? {} : { transform: parts.join(" "), transformOrigin: originCss(data.transform_alignment) };
}

/**
 * A circular layer: a disc centered in the box with the shorter side as its diameter (Flutter
 * `BoxShape.circle`), sized with container query units of a layer that covers the box. `behind`
 * paints it under the child.
 */
export function discLayer(paint: Style, behind: boolean): BoxPart {
  return box(
    {
      position: "absolute",
      inset: 0,
      ...(behind ? { zIndex: -1 } : {}),
      pointerEvents: "none",
      containerType: "size",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    },
    [box({ flex: "none", width: "100cqmin", height: "100cqmin", borderRadius: "50%", ...paint })],
  );
}

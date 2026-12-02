import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { iconBlockSize } from "../layout/metrics.ts";
import { withinParent } from "../layout/parent.ts";
import { ICON_COLOR, box, icon, unlabeledGlyph } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { Frame } from "../layout/sizing.ts";
import type { BoxPart, IconPart, RenderContext, RenderPart, Style } from "../render-tree.ts";
import { blurSigma, cssColor } from "../style.ts";
import { num, obj, str } from "../values.ts";

/**
 * Contract 2.0 `icon`, following Flutter `Icon`: a glyph box `icon_size` square (default 24),
 * centered, in `color` (default the light icon theme color), at `font_weight` and
 * `rotation_degrees`, with `shadows` drawn as blurred copies under it. `semantic_label` names it for
 * assistive technology; `match_text_direction` mirrors it in a right-to-left layout.
 */
export const iconRenderer: BlockRenderer = {
  type: "icon",
  layout: { fixedMain: (data) => iconBlockSize(data) },
  render: (data, context, fill) => iconBox(data, context, (frame) => sizing(fill, context, frame)),
};

/**
 * The box of an `icon`, placed by `place` (its own sizing as a block; an `icon_button` places its
 * glyph rigidly instead).
 */
export function iconBox(data: Data, context: RenderContext, place: (frame: Frame) => Style): BoxPart {
  const size = iconBlockSize(data);
  const label = str(data.semantic_label);
  const own: IconPart = { ...icon({ ...data, icon_size: size }, { name: "", color: ICON_COLOR }), ...(label === undefined ? {} : { label }) };
  const shadows = (Array.isArray(data.shadows) ? data.shadows : []).map((shadow) => obj(shadow) ?? {});
  const layers: RenderPart[] = [...shadows.map((shadow) => shadowLayer(own, shadow)), own];
  const centered: Style = { display: "flex", alignItems: "center", justifyContent: "center" };
  const isolated: Style = shadows.length === 0 ? {} : { position: "relative", isolation: "isolate" };
  const mirrored = data.match_text_direction === true;
  const parts = mirrored ? [mirroredGlyph(layers, size, shadows)] : layers;
  return box({ ...withinParent(place({ width: size, height: size }), context), ...centered, ...(mirrored ? {} : isolated) }, parts);
}

/** One `shadows` entry: an unlabeled copy of the glyph in the shadow color, offset and blurred, under it. */
function shadowLayer(glyph: IconPart, shadow: Data): BoxPart {
  const x = num(shadow.offset_x) ?? 0;
  const y = num(shadow.offset_y) ?? 0;
  const sigma = Math.round(blurSigma(Math.max(0, num(shadow.blur_radius) ?? 0)) * 1000) / 1000;
  const copy: IconPart = { ...unlabeledGlyph(glyph), color: cssColor(shadow.color) ?? "rgb(0, 0, 0)" };
  const layer = box(
    {
      position: "absolute",
      inset: 0,
      zIndex: -1,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      ...(x === 0 && y === 0 ? {} : { transform: `translate(${x}px, ${y}px)` }),
      ...(sigma === 0 ? {} : { filter: `blur(${sigma}px)` }),
    },
    [copy],
  );
  return { ...layer, glyphShadow: true };
}

/**
 * Flutter `IconData.matchTextDirection`: the glyph is mirrored in a right-to-left `Directionality`.
 * On web the layout direction is the ambient CSS `direction`, which an inline style cannot test, so
 * both versions are drawn side by side in a left-to-right strip (as drawn, then `scaleX(-1)`) inside
 * a clip box at the layout start: a left-to-right box shows the strip's left half, a right-to-left
 * one its right half. The clip box reaches `margin` past the glyph on every side (its negative
 * margin keeps the layout at `size`), so a rotated glyph or a shadow is not cut. Only the drawn
 * copy keeps the label.
 */
function mirroredGlyph(layers: readonly RenderPart[], size: number, shadows: readonly Data[]): BoxPart {
  const reach = shadows.reduce<number>(
    (most, shadow) =>
      Math.max(
        most,
        Math.max(Math.abs(num(shadow.offset_x) ?? 0), Math.abs(num(shadow.offset_y) ?? 0)) + 3 * blurSigma(Math.max(0, num(shadow.blur_radius) ?? 0)),
      ),
    0,
  );
  const margin = Math.ceil(size + reach);
  const side = size + 2 * margin;
  const half = (transform?: string, parts: readonly RenderPart[] = layers): BoxPart =>
    box(
      {
        position: "relative",
        isolation: "isolate",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: side,
        height: side,
        ...(transform === undefined ? {} : { transform }),
      },
      parts,
    );
  const unlabeled = layers.map((part) => (part.kind === "icon" ? unlabeledGlyph(part) : part));
  return box(
    { display: "flex", justifyContent: "flex-start", alignItems: "center", flexShrink: 0, overflow: "hidden", width: side, height: side, margin: -margin },
    [box({ display: "flex", direction: "ltr", flexShrink: 0, width: 2 * side }, [half(), half("scaleX(-1)", unlabeled)])],
  );
}

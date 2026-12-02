import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { cornerRadiiCss } from "../layout/corners.ts";
import { iconButtonMetrics } from "../layout/metrics.ts";
import { withinParent } from "../layout/parent.ts";
import { box } from "../layout/parts.ts";
import { FIXED, sizing } from "../layout/sizing.ts";
import type { BoxPart, Style } from "../render-tree.ts";
import { alignmentOf, borderCss, cssColor, flexAlign, joinShadows, paddingCss, shadowCss } from "../style.ts";
import { str } from "../values.ts";
import { iconBox } from "./icon.ts";
import { M3, inkOf } from "./material.ts";
import type { Ink } from "./material.ts";

/**
 * Contract 2.0 `icon_button`, following Flutter `IconButton` / `.filled` / `.filledTonal` /
 * `.outlined` with the Material 3 defaults. Two boxes: the frame is the block's layout box (the
 * padded tap target, see `iconButtonMetrics`), one press target, the visual centered in it; the
 * visual (the Material) carries the padding, the shape, the shadow and the fill, then the state
 * layer, the glyph (an `icon` placed by `alignment_geometry`, default center) and the border on
 * top, inside the edge. A tight parent forces the frame and the visual fills it.
 *
 * Colors: `color` / `background_color` override the variant table (`iconButtonLook`) while
 * enabled; the pressed state layer is the foreground at 10% (outlined unselected: `#1D1B20`).
 * Disabled (`is_enabled` false): `disabled_color` or `#1D1B20` at 38% for the glyph, filled / tonal
 * (and outlined selected) fill `#1D1B20` at 12%, outlined border `#1D1B20` at 12%; no state layer and
 * no press target. `is_selected` true shows `selected_system_name`. `tooltip` is the frame's title
 * and labels the glyph unless `semantic_label` does. `foreground_color`, `margin`, `gradient`,
 * `fixed_size`, `background_image` and `background_overlays` are deprecated and ignored.
 */
export const iconButtonRenderer: BlockRenderer = {
  type: "icon_button",
  layout: {
    // Its frame, from its data alone (the tap target included).
    fixedMain(data, axis) {
      const { frame } = iconButtonMetrics(data);
      return axis === "v" ? frame.height : frame.width;
    },
  },
  render(data, context, fill) {
    const { visual, frame, padding } = iconButtonMetrics(data);
    const variant = ICON_BUTTON_VARIANTS.find((name) => name === data.variant) ?? "standard";
    const selected = typeof data.is_selected === "boolean" ? data.is_selected : undefined;
    const enabled = data.is_enabled !== false;
    const look = iconButtonLook(variant, selected);
    const given = inkOf(data.color);

    const fg: Ink = enabled ? (given ?? look.fg) : (inkOf(data.disabled_color) ?? { ...M3.onSurface, alpha: 0.38 });
    const disabledFill = variant === "filled" || variant === "filled_tonal" || (variant === "outlined" && selected === true);
    const background = enabled ? (cssColor(data.background_color) ?? cssColor(look.bg)) : disabledFill ? cssColor(M3.onSurface, 0.12) : undefined;
    const side =
      data.border !== undefined
        ? borderCss(data.border)
        : look.side === undefined
          ? undefined
          : borderCss({ color: enabled ? look.side : { ...M3.onSurface, alpha: 0.12 }, width: 1 });
    const radii = cornerRadiiCss(data, iconButtonShape(data));
    const alignment = alignmentOf(data.alignment_geometry);

    const name = selected === true ? (str(data.selected_system_name) ?? data.system_name) : data.system_name;
    // The tooltip is the accessibility label and replaces the glyph's semantic_label.
    const label = str(data.tooltip) ?? str(data.semantic_label);
    const glyph = iconBox({ ...data, system_name: name, color: fg, semantic_label: label }, FIXED, (size) => ({
      flex: "0 0 auto",
      width: size.width,
      height: size.height,
    }));
    const layer: Style = { position: "absolute", inset: 0, pointerEvents: "none", ...radii };
    const stateLayer: BoxPart | undefined = enabled
      ? { ...box({ ...layer, zIndex: -1, opacity: 0, backgroundColor: cssColor(given ?? look.overlay, 0.1) }), stateLayer: true }
      : undefined;
    const border = side === undefined ? undefined : box({ ...layer, boxShadow: side });

    const tightW = context.tightW === true;
    const tightH = context.tightH === true;
    const material = box(
      {
        boxSizing: "border-box",
        position: "relative",
        isolation: "isolate",
        display: "flex",
        flexDirection: "row",
        alignItems: flexAlign(alignment.v),
        justifyContent: flexAlign(alignment.h),
        ...(tightH ? { flex: "1 1 0px", minHeight: 0 } : { flex: "0 0 auto", height: visual.height, maxHeight: "100%" }),
        ...(tightW ? { alignSelf: "stretch" } : { width: visual.width, maxWidth: "100%" }),
        ...paddingCss(padding),
        ...radii,
        ...(background === undefined ? {} : { backgroundColor: background }),
        ...joinShadows(shadowCss(data.shadow)),
      },
      [...(stateLayer === undefined ? [] : [stateLayer]), glyph, ...(border === undefined ? [] : [border])],
    );
    const tooltip = str(data.tooltip);
    return {
      ...box(
        {
          ...withinParent(sizing(fill, context, { width: frame.width, height: frame.height }), context),
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        },
        [material],
      ),
      ...(enabled ? { pressable: true as const } : {}),
      ...(tooltip === undefined ? {} : { title: tooltip }),
    };
  },
};

const ICON_BUTTON_VARIANTS = ["standard", "filled", "filled_tonal", "outlined"] as const;
type IconButtonVariant = (typeof ICON_BUTTON_VARIANTS)[number];

/** The foreground, fill, side and pressed-overlay base of a variant in one selection state. */
interface IconButtonLook {
  readonly fg: Ink;
  readonly bg?: Ink;
  readonly side?: Ink;
  readonly overlay: Ink;
}

/**
 * The enabled colors of `variant` (flutter/flutter `icon_button.dart`, `_IconButtonDefaultsM3`,
 * `_FilledIconButtonDefaultsM3`, `_FilledTonalIconButtonDefaultsM3`, `_OutlinedIconButtonDefaultsM3`).
 * `selected`: `true` selected, `false` a toggle that is not selected, `undefined` a plain button.
 */
function iconButtonLook(variant: IconButtonVariant, selected: boolean | undefined): IconButtonLook {
  switch (variant) {
    case "filled":
      return selected === false
        ? { fg: M3.primary, bg: M3.surfaceContainerHighest, overlay: M3.primary }
        : { fg: M3.onPrimary, bg: M3.primary, overlay: M3.onPrimary };
    case "filled_tonal":
      return selected === false
        ? { fg: M3.onSurfaceVariant, bg: M3.surfaceContainerHighest, overlay: M3.onSurfaceVariant }
        : { fg: M3.onSecondaryContainer, bg: M3.secondaryContainer, overlay: M3.onSecondaryContainer };
    case "outlined":
      return selected === true
        ? { fg: M3.onInverseSurface, bg: M3.inverseSurface, overlay: M3.onInverseSurface }
        : { fg: M3.onSurfaceVariant, side: M3.outline, overlay: M3.onSurface };
    case "standard":
      return selected === true ? { fg: M3.primary, overlay: M3.primary } : { fg: M3.onSurfaceVariant, overlay: M3.onSurfaceVariant };
  }
}

/** The shape of an `icon_button`: `shape`, else a rounded rect when a radius is set, else a capsule (Flutter `StadiumBorder`). */
function iconButtonShape(data: Data): string {
  const shape = str(data.shape);
  if (shape === "rect" || shape === "circle" || shape === "capsule") return shape;
  return data.corner_radius !== undefined || data.corner_radii !== undefined ? "rect" : "capsule";
}

import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { cornerRadiiCss } from "../layout/corners.ts";
import { CLIPS, elevationShadowCss } from "../layout/elevation.ts";
import { sizeOf } from "../layout/fill.ts";
import { textButtonMetrics } from "../layout/metrics.ts";
import type { TextButtonVariant } from "../layout/metrics.ts";
import { withinParent } from "../layout/parent.ts";
import { box } from "../layout/parts.ts";
import { FIXED, sizing } from "../layout/sizing.ts";
import type { BoxPart, RenderContext, RenderPart, Style, TextPart } from "../render-tree.ts";
import { alignmentOf, borderCss, boxPaintCss, cssColor, flexAlign, joinShadows, paddingCss, textRunCss, textStyleCss } from "../style.ts";
import { num, obj, str } from "../values.ts";
import { iconBox } from "./icon.ts";
import { M3 } from "./material.ts";
import type { Ink } from "./material.ts";

/**
 * Contract 2.0 `text_button`, following Flutter `TextButton` / `TextButton.icon` and the Material 3
 * `FilledButton`, `FilledButton.tonal`, `ElevatedButton` and `OutlinedButton` (`variant`). Two
 * boxes, as `icon_button`: the frame is the block's layout box (the padded tap target, see
 * `textButtonMetrics`), one press target with button semantics, the visual centered in it; the
 * visual (the Material) carries the constraints, the padding, the shape, then paints bottom to top:
 * the elevation shadow, the fill (`gradient`, else `background_color`, else the variant), the border
 * (an inset after the shadow), the pressed overlay (`overlay_color`, else the foreground at 10%), the
 * label and icon. The content (icon 18 + gap 8 + label, `icon_alignment` start or end) hugs, placed
 * by `alignment_geometry` (default center); the label is an S19 text with soft wrap in M3
 * `labelLarge`. Never greedy, never a flex child; a tight parent forces the frame and the visual
 * fills it. `clip_behavior` other than `none` clips the content to the shape.
 *
 * Disabled (`is_enabled` false): label and icon `#1D1B20` at 38% (an explicit `icon.color` stays),
 * filled / tonal / elevated fill `#1D1B20` at 12%, outlined side `#1D1B20` at 12%, elevation 0, no
 * overlay, no press target. Web deviations: `circle` rounds by 50% (an ellipse on a non-square
 * button); the elevation maps to the CSS M3 level shadow. `fixed_size`, `margin`, `background_image`
 * and `background_overlays` are deprecated and ignored.
 */
export const textButtonRenderer: BlockRenderer = {
  type: "text_button",
  layout: {
    // Flutter `ButtonStyleButton` hugs its content (`Align` with width / height factor 1), so it never
    // fills. Its length is known from the data only along a `size` axis (fixedSize); otherwise the label decides.
    fixedMain(data, axis) {
      const length = axis === "v" ? sizeOf(data).height : sizeOf(data).width;
      const { visual, frame } = textButtonMetrics(data);
      const exact = axis === "v" ? visual.height : visual.width;
      if (length === undefined || exact === undefined) return undefined;
      return Math.max(exact, axis === "v" ? frame.minHeight : frame.minWidth);
    },
  },
  render(data, context, fill) {
    const metrics = textButtonMetrics(data);
    const { w, h } = metrics;
    const enabled = data.is_enabled !== false;
    const material = visual(data, context, metrics, enabled);
    const frameW = w.exact === undefined ? undefined : Math.max(w.exact, metrics.frame.minWidth);
    const frameH = h.exact === undefined ? undefined : Math.max(h.exact, metrics.frame.minHeight);
    return {
      ...box(
        {
          ...withinParent(sizing(fill, context, { width: frameW, height: frameH }), context),
          // On an unbounded width (`hugW`) nothing clamps the minimum, so it is a plain length: a percentage
          // would drop out of a hugging parent's max-content width (an `alert_banner` overflow bar, S33).
          ...(frameW === undefined ? { minWidth: context.hugW === true ? metrics.frame.minWidth : `min(${metrics.frame.minWidth}px, 100%)` } : {}),
          // iOS limits the frame and its minimum to the height the parent offers (`min(frame, proposal)`).
          ...(frameH === undefined ? { minHeight: context.hugH === true ? metrics.frame.minHeight : `min(${metrics.frame.minHeight}px, 100%)` } : {}),
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        },
        [material],
      ),
      role: "button",
      ...(enabled ? { pressable: true as const } : { ariaDisabled: true as const }),
    };
  },
};

/** The enabled foreground, fill, side, default elevation and whether the default shadow color is opaque. */
interface TextButtonLook {
  readonly fg: Ink;
  readonly bg?: Ink;
  readonly side?: Ink;
  readonly elevation: number;
  readonly shadow: boolean;
}

/**
 * The enabled defaults of `variant` (flutter/flutter main 66b3ad9: `_TextButtonDefaultsM3`,
 * `_FilledButtonDefaultsM3`, `_FilledTonalButtonDefaultsM3`, `_ElevatedButtonDefaultsM3`,
 * `_OutlinedButtonDefaultsM3`). The shadow color is `#000000` for filled / tonal / elevated and
 * transparent for text / outlined, so an `elevation` on those draws no shadow.
 */
function textButtonLook(variant: TextButtonVariant): TextButtonLook {
  switch (variant) {
    case "filled":
      return { fg: M3.onPrimary, bg: M3.primary, elevation: 0, shadow: true };
    case "filled_tonal":
      return { fg: M3.onSecondaryContainer, bg: M3.secondaryContainer, elevation: 0, shadow: true };
    case "elevated":
      return { fg: M3.primary, bg: M3.surfaceContainerLow, elevation: 1, shadow: true };
    case "outlined":
      return { fg: M3.primary, side: M3.outline, elevation: 0, shadow: false };
    case "text":
      return { fg: M3.primary, elevation: 0, shadow: false };
  }
}

/** The label, icon and disabled fill color: `onSurface` at 38%. */
const DISABLED_INK: Ink = { ...M3.onSurface, alpha: 0.38 };

/**
 * The foreground: disabled, `DISABLED_INK`; else `style.foreground_color`, which wins over
 * `foreground_color` (S23), else the variant's. The icon and the pressed overlay follow it too.
 */
function foreground(data: Data, look: TextButtonLook, enabled: boolean): Ink {
  if (!enabled) return DISABLED_INK;
  const styleInk = obj(data.style)?.foreground_color;
  if (cssColor(styleInk) !== undefined) return styleInk as Ink;
  if (cssColor(data.foreground_color) !== undefined) return data.foreground_color as Ink;
  return look.fg;
}

/** The visual (the Material): constraints, padding, shape, paint, the state layer and the content. */
function visual(data: Data, context: RenderContext, metrics: ReturnType<typeof textButtonMetrics>, enabled: boolean): BoxPart {
  const { variant, padding, w, h } = metrics;
  const look = textButtonLook(variant);
  const fg = foreground(data, look, enabled);

  const filled = variant === "filled" || variant === "filled_tonal" || variant === "elevated";
  const paint: Style = enabled
    ? boxPaintCss({ color: data.background_color ?? look.bg, gradient: data.gradient })
    : filled
      ? { backgroundColor: cssColor(M3.onSurface, 0.12) }
      : {};
  const elevation = enabled ? Math.max(0, num(data.elevation) ?? look.elevation) : 0;
  const shadowColor = cssColor(data.shadow_color) !== undefined ? data.shadow_color : look.shadow ? { color: "#000000" } : undefined;
  const shadow = shadowColor === undefined ? undefined : elevationShadowCss(elevation, shadowColor);
  const side =
    data.border !== undefined ? borderCss(data.border) : look.side === undefined ? undefined : borderCss({ color: enabled ? look.side : { ...M3.onSurface, alpha: 0.12 }, width: 1 });
  const shape = str(data.shape);
  const radii = cornerRadiiCss(data, shape === "rect" || shape === "circle" ? shape : "capsule");
  const clip = typeof data.clip_behavior === "string" && CLIPS.includes(data.clip_behavior);
  const alignment = alignmentOf(data.alignment_geometry);
  const overlay: BoxPart | undefined = enabled
    ? {
        ...box({ position: "absolute", inset: 0, pointerEvents: "none", ...radii, zIndex: -1, opacity: 0, backgroundColor: cssColor(data.overlay_color) ?? cssColor(fg, 0.1) }),
        stateLayer: true,
      }
    : undefined;

  const tightW = context.tightW === true;
  const tightH = context.tightH === true;
  return box(
    {
      boxSizing: "border-box",
      position: "relative",
      isolation: "isolate",
      display: "flex",
      flexDirection: "row",
      alignItems: flexAlign(alignment.v),
      justifyContent: flexAlign(alignment.h),
      ...(tightH
        ? { flex: "1 1 0px", minHeight: 0 }
        : { flex: "0 0 auto", minHeight: context.hugH === true ? h.lo : `min(${h.lo}px, 100%)`, ...(h.exact !== undefined ? { height: h.exact } : Number.isFinite(h.hi) ? { maxHeight: h.hi } : {}) }),
      // The minimum is clamped by the frame (Flutter enforces the parent's constraints); the maximum is a
      // plain length so the frame hugs it (a percentage maximum is ignored for intrinsic sizes).
      ...(tightW
        ? { alignSelf: "stretch" }
        : { minWidth: `min(${w.lo}px, 100%)`, ...(w.exact !== undefined ? { width: w.exact, maxWidth: "100%" } : Number.isFinite(w.hi) ? { maxWidth: w.hi } : {}) }),
      ...paddingCss(padding),
      ...radii,
      ...paint,
      ...joinShadows(shadow, side),
      ...(clip ? { overflow: "hidden" } : {}),
    },
    [...(overlay === undefined ? [] : [overlay]), content(data, fg, enabled)],
  );
}

/** The content row: the label and the optional 18 point icon (`icon_alignment` start or end), gap 8. */
function content(data: Data, fg: Ink, enabled: boolean): BoxPart {
  const style = labelStyle(obj(data.style));
  const ownStyle = enabled ? style : { ...style, foreground_color: DISABLED_INK };
  const run = textRunCss(ownStyle);
  const label: TextPart = {
    kind: "text",
    style: { ...textStyleCss(ownStyle, { fontSize: 14, color: cssColor(fg) }), whiteSpace: "pre-wrap", overflowWrap: "break-word", flex: "0 1 auto", minWidth: 0, minHeight: "1lh" },
    runs: [{ text: typeof data.text === "string" ? data.text : "", ...(run === undefined ? {} : { style: run }) }],
  };
  const iconData = obj(data.icon);
  const glyph =
    iconData === undefined
      ? undefined
      : iconBox(
          { ...iconData, icon_size: num(iconData.icon_size) ?? 18, color: cssColor(iconData.color) === undefined ? fg : iconData.color },
          FIXED,
          (size) => ({ flex: "0 0 auto", width: size.width, height: size.height }),
        );
  const ordered: RenderPart[] = glyph === undefined ? [label] : data.icon_alignment === "end" ? [label, glyph] : [glyph, label];
  return box({ display: "flex", flexDirection: "row", alignItems: "center", gap: 8, flex: "0 1 auto", minWidth: 0 }, ordered);
}

/** The label style: M3 `labelLarge` (14, w500, letter spacing 0.1, height 1.43, even leading) under `style`. */
function labelStyle(style: Data | undefined): Data {
  const lineSet = style?.height !== undefined || style?.line_height !== undefined;
  return { font_size: 14, font_weight: "medium", letter_spacing: 0.1, ...(lineSet ? {} : { height: 1.43, leading_distribution: "even" }), ...style };
}

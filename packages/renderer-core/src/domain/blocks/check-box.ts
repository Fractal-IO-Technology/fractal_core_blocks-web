import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { TAP_TARGET, VISUAL_DENSITY } from "../layout/metrics.ts";
import { withinParent } from "../layout/parent.ts";
import { box, text } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { BoxPart, Style } from "../render-tree.ts";
import { PRIMARY_COLOR, cssColor, textStyleCss } from "../style.ts";
import { num, obj, str } from "../values.ts";
import { M3, inkOf } from "./material.ts";
import type { Ink } from "./material.ts";

/** Flutter `Checkbox.width`: the side of the box. */
const CHECK_BOX_SIZE = 18;
/** Flutter `_kStrokeWidth`: the default side and the check / dash stroke. */
const CHECK_BOX_STROKE = 2;
/** Flutter `kRadialReactionRadius`: the pressed overlay circle. */
const CHECK_BOX_OVERLAY_RADIUS = 20;
/** Flutter `kRadialReactionAlpha` (0x1F): the checked pressed overlay of a set `activeColor`. */
const RADIAL_REACTION_ALPHA = 0x1f / 255;
/** The light M3 baseline roles `_CheckboxDefaultsM3` reads beyond `M3` (colorScheme.error, surface). */
const M3_ERROR: Ink = { color: "#B3261E" };
const M3_SURFACE: Ink = { color: "#FEF7FF" };
/** Flutter `_CheckboxPainter` paths on the 18 box (`checkbox.dart` 755–757, 777–779). */
const CHECK_PATH = "M2.7 8.1L7.2 12.6L15.3 4.5";
const DASH_PATH = "M3.6 9L14.4 9";

/**
 * Contract 2.0 `check_box`, following Flutter `Checkbox` with the Material 3 defaults
 * (`_CheckboxDefaultsM3`).
 *
 * Layout: the frame is 48 × 48 (`tap_target_size` `padded`, the default) or 40 × 40
 * (`shrink_wrap`), plus 4 per `visual_density` step on both axes; the 18 box sits in its center. With
 * a `title` (an extension) the block is a row of the frame and the title with no gap, the frame on the
 * `control_affinity` side (`leading` default, following the layout direction), the title vertically
 * centered on the frame; otherwise the block is the frame. It hugs, never greedy, never a flex child;
 * a tight parent forces the block and the box stays centered.
 *
 * Paint, bottom to top: the pressed overlay (a circle of radius 20, drawn transparent and shown while
 * the frame is pressed), the fill, the side (inside the edge), the check or the dash (an SVG path,
 * stroke 2). Checked and mixed: fill `active_color` (alias `foreground_color`), else `#B3261E` with
 * `is_error`, else `#6750A4`; no side. Unchecked: no fill, side = the set `side` (a left-out field
 * keeps its default) over the state default (2 `#49454F`, error `#B3261E`, disabled `#1D1B20` 38%).
 * The mark is `check_color` in every state, else `#FFFFFF`, disabled `#FEF7FF`. Disabled
 * (`is_enabled` false): checked fill `#1D1B20` 38% (`active_color` ignored), title `#1D1B20` 38%, no
 * press target. Overlay: checked with `active_color` its color at 0x1F, else error `#B3261E`, checked
 * `#1D1B20`, unchecked `#6750A4`, at 10%. Semantics: role checkbox, `aria-checked` true / false /
 * mixed, named by `semantic_label`, else the `title`. The other common keys are deprecated and ignored.
 */
export const checkBoxRenderer: BlockRenderer = {
  type: "check_box",
  render(data, context, fill) {
    const value = checkBoxValue(data);
    const selected = value !== false;
    const enabled = data.is_enabled !== false;
    const error = data.is_error === true;
    const density = VISUAL_DENSITY[str(data.visual_density) ?? "standard"] ?? 0;
    const size = Math.max(0, (data.tap_target_size === "shrink_wrap" ? 40 : TAP_TARGET) + density);
    const active = inkOf(data.active_color) ?? inkOf(data.foreground_color);
    const disabledInk: Ink = { ...M3.onSurface, alpha: 0.38 };

    const background = !selected ? undefined : !enabled ? cssColor(disabledInk) : cssColor(active ?? (error ? M3_ERROR : M3.primary));
    const given = obj(data.side);
    const sideDefault: Ink = !enabled ? disabledInk : error ? M3_ERROR : M3.onSurfaceVariant;
    const sideWidth = selected ? 0 : Math.max(0, num(given?.width) ?? CHECK_BOX_STROKE);
    const sideColor = cssColor(inkOf(given?.color) ?? sideDefault);
    const markColor = cssColor(inkOf(data.check_color) ?? (enabled ? M3.onPrimary : M3_SURFACE)) ?? "rgb(255, 255, 255)";
    // Flutter `withAlpha` replaces the color's own alpha; `cssColor`'s factor would multiply it.
    const overlayColor =
      selected && active !== undefined
        ? cssColor({ ...active, alpha: 1 }, RADIAL_REACTION_ALPHA)
        : cssColor(error ? M3_ERROR : selected ? M3.onSurface : M3.primary, 0.1);

    const diameter = 2 * CHECK_BOX_OVERLAY_RADIUS;
    const overlay: BoxPart | undefined = enabled
      ? {
          ...box({
            position: "absolute",
            left: "50%",
            top: "50%",
            width: diameter,
            height: diameter,
            transform: "translate(-50%, -50%)",
            borderRadius: "50%",
            opacity: 0,
            pointerEvents: "none",
            backgroundColor: overlayColor,
          }),
          stateLayer: true,
        }
      : undefined;
    const square = box(
      {
        position: "relative",
        boxSizing: "border-box",
        flex: "0 0 auto",
        width: CHECK_BOX_SIZE,
        height: CHECK_BOX_SIZE,
        borderRadius: Math.max(0, num(data.corner_radius) ?? 2),
        ...(background === undefined ? {} : { backgroundColor: background }),
        ...(sideWidth > 0 && sideColor !== undefined ? { boxShadow: `inset 0 0 0 ${sideWidth}px ${sideColor}` } : {}),
      },
      value === true ? [checkMark(CHECK_PATH, markColor)] : value === null ? [checkMark(DASH_PATH, markColor)] : [],
    );
    const centered: Style = { position: "relative", display: "flex", alignItems: "center", justifyContent: "center" };
    const parts = [...(overlay === undefined ? [] : [overlay]), square];

    const title = typeof data.title === "string" ? data.title : "";
    const label = str(data.semantic_label) ?? (title === "" ? undefined : title);
    const semantics = {
      role: "checkbox" as const,
      ariaChecked: value === null ? ("mixed" as const) : value ? ("true" as const) : ("false" as const),
      ...(label === undefined ? {} : { ariaLabel: label }),
      ...(enabled ? { pressable: true as const } : { ariaDisabled: true as const }),
    };
    if (title === "") return { ...box({ ...withinParent(sizing(fill, context, { width: size, height: size }), context), ...centered }, parts), ...semantics };

    const titleCss = textStyleCss(data.style, { fontSize: 14, color: PRIMARY_COLOR });
    const caption = text({ ...titleCss, ...(enabled ? {} : { color: cssColor(disabledInk) }), whiteSpace: "nowrap", flex: "0 0 auto" }, title, data.style);
    const frame = box({ ...centered, flex: "0 0 auto", width: size, height: size }, parts);
    return {
      ...box(
        { ...withinParent(sizing(fill, context), context), display: "flex", flexDirection: "row", alignItems: "center" },
        data.control_affinity === "trailing" ? [caption, frame] : [frame, caption],
      ),
      ...semantics,
    };
  },
};

/** The value a `check_box` shows: `is_checked`; `null` (mixed) only with `tristate`; absent false. */
function checkBoxValue(data: Data): boolean | null {
  if (data.is_checked === null) return data.tristate === true ? null : false;
  return data.is_checked === true;
}

/** An SVG stroke of `path` on the 18 box, as a CSS background image (paint only: a blueprint drops it). */
function checkMark(path: string, color: string): BoxPart {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${CHECK_BOX_SIZE} ${CHECK_BOX_SIZE}'><path d='${path}' fill='none' stroke='${color}' stroke-width='${CHECK_BOX_STROKE}'/></svg>`;
  return box({
    position: "absolute",
    inset: 0,
    pointerEvents: "none",
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    backgroundSize: "100% 100%",
  });
}

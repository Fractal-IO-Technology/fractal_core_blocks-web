import type { Style } from "./render-tree.ts";
import { num, obj, str } from "./values.ts";

/**
 * CSS for the contract's shared value types (colors, gradients, padding, text
 * styles, ...), following the decoding rules of JSON-CONTRACT.md section 3 and
 * section 6. Values come from unvalidated data, so every reader is lenient.
 */

/** iOS light-mode label colors (`Color.primary`, `.secondary`). */
export const PRIMARY_COLOR = "#000000";
export const SECONDARY_COLOR = "rgba(60, 60, 67, 0.6)";

/** System font stacks for the four `font_design` values. */
const FONT_STACKS = {
  default: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif',
  rounded: 'ui-rounded, "SF Pro Rounded", -apple-system, system-ui, sans-serif',
  monospaced: 'ui-monospace, "SF Mono", Menlo, monospace',
  serif: 'ui-serif, "New York", Georgia, serif',
} as const;

export const SYSTEM_FONT = FONT_STACKS.default;

export const FONT_WEIGHTS: Readonly<Record<string, number>> = {
  ultra_light: 100,
  thin: 200,
  light: 300,
  regular: 400,
  medium: 500,
  semi_bold: 600,
  bold: 700,
  heavy: 800,
  black: 900,
};

const HEX_PATTERN = /^#?([0-9a-fA-F]{6})$/;

/**
 * A contract color (`{ color: "#RRGGBB", alpha? }`) as CSS. Any other shape or
 * hex string counts as absent (section 3.10). `alphaFactor` multiplies the
 * alpha, for overlay opacity.
 */
export function cssColor(value: unknown, alphaFactor = 1): string | undefined {
  const color = obj(value);
  const hex = HEX_PATTERN.exec(str(color?.color) ?? "")?.[1];
  if (hex === undefined) return undefined;
  const alpha = Math.max(0, Math.min(1, num(color?.alpha) ?? 1)) * alphaFactor;
  const [r, g, b] = [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${round(alpha)})`;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export type HAlign = "start" | "center" | "end";
export type VAlign = "top" | "center" | "bottom";

/** One of the 9 `Alignment` values (also the unit points), split per axis. */
export function alignmentOf(value: unknown, fallback = "center"): { h: HAlign; v: VAlign } {
  const name = str(value) ?? fallback;
  const [vertical, horizontal] = name === "center" ? ["center", "center"] : name.split("_");
  const h: HAlign = horizontal === "start" || horizontal === "end" ? horizontal : "center";
  const v: VAlign = vertical === "top" || vertical === "bottom" ? vertical : "center";
  return { h, v };
}

/** Flex keyword for a start / center / end alignment. */
export function flexAlign(value: HAlign | VAlign | "start" | "end"): string {
  if (value === "start" || value === "top") return "flex-start";
  if (value === "end" || value === "bottom") return "flex-end";
  return "center";
}

const TOP_START: readonly [number, number] = [0, 0];

const UNIT_POINTS: Readonly<Record<string, readonly [number, number]>> = {
  top_start: TOP_START,
  top_center: [0.5, 0],
  top_end: [1, 0],
  center_start: [0, 0.5],
  center: [0.5, 0.5],
  center_end: [1, 0.5],
  bottom_start: [0, 1],
  bottom_center: [0.5, 1],
  bottom_end: [1, 1],
};

/** A unit point; unknown values become `top_start` (section 6.1, Gradient). */
function unitPoint(value: unknown, fallback: string): readonly [number, number] {
  const name = value === undefined ? fallback : str(value);
  return UNIT_POINTS[name ?? ""] ?? TOP_START;
}

/** Whether `value` is one of the 9 `Alignment` values. */
export function isAlignment(value: unknown): boolean {
  return typeof value === "string" && Object.hasOwn(UNIT_POINTS, value);
}

/**
 * An alignment as a CSS position (`transform-origin`). Absent, it is the physical top left
 * corner, in both layout directions; start / end map to left / right because the preview lays
 * out left to right only.
 */
export function originCss(value: unknown): string {
  if (value === undefined) return TOP_LEFT;
  const [x, y] = unitPoint(value, "top_start");
  return `${x * 100}% ${y * 100}%`;
}

const TOP_LEFT = "0% 0%";

/** Gradient stops decoded as iOS does (section 3.9). */
export function gradientStops(value: unknown): { color: unknown; location: number }[] {
  const stops = obj(value)?.stops;
  if (!Array.isArray(stops)) return [];
  const kept: { color: unknown; location?: number }[] = [];
  for (const entry of stops) {
    const stop = obj(entry);
    if (stop === undefined) break;
    if (stop.color === undefined || stop.color === null) continue;
    const color = obj(stop.color);
    if (color === undefined || typeof color.color !== "string" || (color.alpha !== undefined && num(color.alpha) === undefined)) break;
    if (stop.location !== undefined && stop.location !== null && num(stop.location) === undefined) break;
    kept.push({ color: stop.color, location: num(stop.location) });
  }
  return kept.map((stop, index) => ({
    color: stop.color,
    location: stop.location ?? (kept.length === 1 ? 0 : index / (kept.length - 1)),
  }));
}

/**
 * A contract gradient as a CSS `linear-gradient`, or `undefined` when it has no
 * stops. Stop locations are projected from the `start`→`end` segment onto the
 * CSS gradient line (exact for a square frame).
 */
export function cssGradient(value: unknown, alphaFactor = 1): string | undefined {
  const stops = gradientStops(value);
  if (stops.length === 0) return undefined;
  const gradient = obj(value);
  const [sx, sy] = unitPoint(gradient?.start, "top_center");
  const [ex, ey] = unitPoint(gradient?.end, "bottom_center");
  const colors = stops.map((stop) => cssColor(stop.color, alphaFactor) ?? "transparent");
  if (sx === ex && sy === ey) return `linear-gradient(${colors[0]}, ${colors[0]})`;

  const angle = Math.atan2(ex - sx, -(ey - sy));
  const dir = [Math.sin(angle), -Math.cos(angle)] as const;
  const length = Math.abs(dir[0]) + Math.abs(dir[1]);
  const along = (x: number, y: number) => ((x - 0.5) * dir[0] + (y - 0.5) * dir[1]) / length + 0.5;
  const from = along(sx, sy);
  const to = along(ex, ey);
  const parts = stops.map((stop, index) => `${colors[index]} ${round((from + stop.location * (to - from)) * 100)}%`);
  return `linear-gradient(${round((angle * 180) / Math.PI)}deg, ${parts.join(", ")})`;
}

export interface Edges {
  readonly top: number;
  readonly bottom: number;
  readonly start: number;
  readonly end: number;
}

const NO_EDGES: Edges = { top: 0, bottom: 0, start: 0, end: 0 };

/** The layout direction `left` / `right` are resolved in. The preview lays out left to right. */
export type LayoutDirection = "ltr" | "rtl";

const ANCHORS = ["top", "bottom", "start", "end", "left", "right", "horizontal", "vertical", "all"] as const;

type Anchor = (typeof ANCHORS)[number];

function isAnchor(value: string): value is Anchor {
  return (ANCHORS as readonly string[]).includes(value);
}

/**
 * Padding entries resolved per edge, shared by every padding list (`padding`,
 * `margin`, the text button and list row paddings, `content_padding`; section
 * 6.1, Padding entry): for each edge a specific anchor (`top`, `bottom`,
 * `start`, `end`, `left`, `right`) wins over its axis (`vertical`,
 * `horizontal`), which wins over `all` (else `fallback`). `left` / `right` are
 * absolute (Flutter `EdgeInsets`): in `direction` they name the start or the
 * end edge, and a directional and an absolute anchor on the same edge add up
 * (Flutter `EdgeInsets` + `EdgeInsetsDirectional`). The first entry of a
 * repeated anchor wins; unknown anchors are ignored. `undefined` when no
 * honored anchor is present.
 */
export function resolveEdges(value: unknown, fallback = 0, direction: LayoutDirection = "ltr"): (Edges & { all?: number }) | undefined {
  if (!Array.isArray(value)) return undefined;
  const found: Partial<Record<Anchor, number>> = {};
  for (const entry of value) {
    const anchor = str(obj(entry)?.anchor);
    const constant = num(obj(entry)?.constant);
    if (constant === undefined || anchor === undefined || !isAnchor(anchor)) continue;
    found[anchor] ??= constant;
  }
  if (Object.keys(found).length === 0) return undefined;
  const base = found.all ?? fallback;
  const vertical = found.vertical ?? base;
  const horizontal = found.horizontal ?? base;
  const [startAbsolute, endAbsolute] = direction === "rtl" ? [found.right, found.left] : [found.left, found.right];
  const inline = (directional: number | undefined, absolute: number | undefined) =>
    directional === undefined && absolute === undefined ? horizontal : (directional ?? 0) + (absolute ?? 0);
  return {
    top: found.top ?? vertical,
    bottom: found.bottom ?? vertical,
    start: inline(found.start, startAbsolute),
    end: inline(found.end, endAbsolute),
    ...(found.all === undefined ? {} : { all: found.all }),
  };
}

export function paddingCss(edges: Edges = NO_EDGES): Style {
  return {
    paddingTop: edges.top,
    paddingBottom: edges.bottom,
    paddingInlineStart: edges.start,
    paddingInlineEnd: edges.end,
  };
}

const DECORATION_LINES: Readonly<Record<string, string>> = {
  underline: "underline",
  line_through: "line-through",
  overline: "overline",
};

const DECORATION_STYLES = new Set(["solid", "double", "dotted", "dashed", "wavy"]);

/**
 * The thickness of a font's own decoration line, as a fraction of the font size. CSS cannot scale
 * `from-font`, so `decoration_thickness` (Flutter: a multiplier of the font's thickness) multiplies
 * this approximation. Web deviation: the real font value differs slightly per font.
 */
const FONT_DECORATION_THICKNESS = 1 / 15;

/** Flutter `Shadow.convertRadiusToSigma`: the Gaussian sigma of a blur radius. */
export function blurSigma(radius: number): number {
  return radius > 0 ? radius * 0.57735 + 0.5 : 0;
}

/**
 * A text style (section 6.1; Flutter `TextStyle`, contract 2.0) as CSS. `fontSize` is the block's
 * default size, `scale` the text `config.text_scaler`.
 *
 * - `height` is the line height as a multiple of the font size (a unitless CSS `line-height`); the
 *   deprecated `line_height` (points) is honored only when `height` is absent. Web deviation:
 *   `leading_distribution` is not read, CSS always splits the leading evenly (Flutter `even`).
 * - `decoration` (`underline`, `line_through`, `overline`) with `decoration_color` (absent = the
 *   text color), `decoration_style` (default `solid`) and `decoration_thickness` (a multiplier of
 *   the font's thickness, see `FONT_DECORATION_THICKNESS`).
 * - `word_spacing`, `font_family_fallback` (tried in order after `font_family`, or after the default
 *   font when `font_family` is absent), and every `shadows`
 *   entry, defaulting to Flutter's `Shadow`: opaque black, offset 0, blur 0 (the CSS blur is twice
 *   Flutter's sigma).
 * - `background_color` is painted behind the glyphs, so it belongs on an inline run: see `textRunCss`.
 */
export function textStyleCss(value: unknown, defaults: { fontSize: number; color?: string; scale?: number }): Style {
  const style = obj(value);
  const fontSize = (num(style?.font_size) ?? defaults.fontSize) * (defaults.scale ?? 1);
  const css: Style = {
    fontSize,
    fontWeight: FONT_WEIGHTS[str(style?.font_weight) ?? "regular"] ?? 400,
    fontFamily: fontFamilyOf(style),
  };
  const color = cssColor(style?.foreground_color) ?? defaults.color;
  if (color !== undefined) css.color = color;
  if (style?.italic === true) css.fontStyle = "italic";
  const letterSpacing = num(style?.letter_spacing);
  if (letterSpacing !== undefined) css.letterSpacing = letterSpacing;
  const wordSpacing = num(style?.word_spacing);
  if (wordSpacing !== undefined) css.wordSpacing = wordSpacing;
  const height = num(style?.height);
  const lineHeight = num(style?.line_height);
  const lines = iosLines(value, fontSize);
  if (height !== undefined && height > 0) css.lineHeight = height;
  else if (lines !== undefined) css.lineHeight = `${round(lines.natural + lines.extra)}px`;
  // A custom font keeps its own line height, with line_height as extra spacing on top.
  else if (lineHeight !== undefined) css.lineHeight = `${round(fontSize * 1.2 + Math.max(0, lineHeight - fontSize))}px`;
  const line = DECORATION_LINES[str(style?.decoration) ?? ""];
  if (line !== undefined) {
    css.textDecorationLine = line;
    const decorationStyle = str(style?.decoration_style);
    if (decorationStyle !== undefined && DECORATION_STYLES.has(decorationStyle)) css.textDecorationStyle = decorationStyle as Style["textDecorationStyle"];
    const decorationColor = cssColor(style?.decoration_color);
    if (decorationColor !== undefined) css.textDecorationColor = decorationColor;
    const thickness = num(style?.decoration_thickness);
    if (thickness !== undefined && thickness >= 0) css.textDecorationThickness = `${round(thickness * FONT_DECORATION_THICKNESS)}em`;
  }
  const shadows = (Array.isArray(style?.shadows) ? style.shadows : []).map(obj).filter((shadow) => shadow !== undefined);
  if (shadows.length > 0) {
    css.textShadow = shadows
      .map((shadow) => {
        const shade = cssColor(shadow.color) ?? "rgb(0, 0, 0)";
        const blur = round(2 * blurSigma(Math.max(0, num(shadow.blur_radius) ?? 0)));
        return `${num(shadow.offset_x) ?? 0}px ${num(shadow.offset_y) ?? 0}px ${blur}px ${shade}`;
      })
      .join(", ");
  }
  return css;
}

/**
 * iOS's line height of the system font designs (SF, SF Rounded, New York): `UIFont.lineHeight` is
 * 1.1934 × the point size for each of them (the goldens' one-line texts, rounded up to 1/3pt).
 */
const IOS_LINE_HEIGHT = 1.1934;

/**
 * The lines of a text in a system font design with no `height` multiplier, as iOS lays them out:
 * `natural` is the font's line height and `extra` the deprecated `line_height` minus the font size,
 * which iOS adds between lines only (`.lineSpacing`). Undefined for a custom `font_family` or the
 * monospaced design, which keep CSS's own line height.
 */
export function iosLines(value: unknown, fontSize: number): { natural: number; extra: number } | undefined {
  const style = obj(value);
  const height = num(style?.height);
  if (height !== undefined && height > 0) return undefined;
  const design = str(style?.font_design);
  if (design === "monospaced") return undefined;
  if (design === undefined && str(style?.font_family) !== undefined) return undefined;
  const lineHeight = num(style?.line_height);
  return { natural: fontSize * IOS_LINE_HEIGHT, extra: lineHeight === undefined ? 0 : Math.max(0, lineHeight - fontSize) };
}

/**
 * The inline run style of a text style: `background_color` (Flutter `TextStyle.backgroundColor`),
 * painted behind the glyphs of each line rather than behind the whole text box. `undefined` when the
 * style has none.
 */
export function textRunCss(value: unknown): Style | undefined {
  const background = cssColor(obj(value)?.background_color);
  return background === undefined ? undefined : { backgroundColor: background };
}

function fontFamilyOf(style: Readonly<Record<string, unknown>> | undefined): string {
  const fallback = (Array.isArray(style?.font_family_fallback) ? style.font_family_fallback : [])
    .filter((family): family is string => typeof family === "string" && family.trim() !== "")
    .map((family) => `"${family.replaceAll('"', "")}", `)
    .join("");
  const design = str(style?.font_design);
  if (design === "rounded" || design === "monospaced" || design === "serif") return FONT_STACKS[design];
  if (design === "default") return FONT_STACKS.default;
  const family = str(style?.font_family);
  // Flutter: with no `font_family` the default font stays primary; the fallbacks only cover glyphs it lacks.
  if (family === undefined) return fallback === "" ? FONT_STACKS.default : `${FONT_STACKS.default}, ${fallback.slice(0, -2)}`;
  if (family.toLowerCase().includes("rounded")) return FONT_STACKS.rounded;
  return `"${family.replaceAll('"', "")}", ${fallback}${FONT_STACKS.default}`;
}

/** Line limit as CSS: one line truncates with an ellipsis, more lines clamp. */
export function lineLimitCss(lines: number | undefined): Style {
  if (lines === undefined || lines < 1) return {};
  if (lines === 1) return { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  return { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden" };
}

/**
 * CSS `box-shadow` of a contract shadow (blur radius ≈ 2× the SwiftUI radius). `defaultColor`
 * applies when the shadow has no valid color (`container` passes Flutter's opaque black).
 */
export function shadowCss(value: unknown, radiusOnly = false, defaultColor = "rgba(0, 0, 0, 0.33)"): string | undefined {
  const shadow = obj(value);
  if (shadow === undefined) return undefined;
  const radius = num(shadow.radius) ?? 0;
  const x = radiusOnly ? 0 : (num(shadow.x) ?? 0);
  const y = radiusOnly ? 0 : (num(shadow.y) ?? 0);
  const color = (radiusOnly ? undefined : cssColor(shadow.color)) ?? defaultColor;
  if (radius === 0 && x === 0 && y === 0) return undefined;
  return `${x}px ${y}px ${radius * 2}px ${color}`;
}

/**
 * A contract border as an inset `box-shadow`: SwiftUI strokes it as an overlay,
 * so it never changes the block's size. `undefined` without a valid color.
 */
export function borderCss(value: unknown): string | undefined {
  const border = obj(value);
  const color = cssColor(border?.color);
  const width = num(border?.width) ?? 1;
  if (color === undefined || width <= 0) return undefined;
  return `inset 0 0 0 ${width}px ${color}`;
}

export function joinShadows(...shadows: (string | undefined)[]): Style {
  const list = shadows.filter((shadow): shadow is string => shadow !== undefined);
  return list.length === 0 ? {} : { boxShadow: list.join(", ") };
}

const BLEND_MODES: Readonly<Record<string, string>> = {
  multiply: "multiply",
  screen: "screen",
  overlay: "overlay",
  darken: "darken",
  lighten: "lighten",
  color_dodge: "color-dodge",
  color_burn: "color-burn",
  hard_light: "hard-light",
  soft_light: "soft-light",
  difference: "difference",
  exclusion: "exclusion",
  hue: "hue",
  saturation: "saturation",
  color: "color",
  luminosity: "luminosity",
};

/** A CSS blend mode for a contract blend mode; `undefined` for `normal` and unknown values. */
export function cssBlendMode(value: unknown): string | undefined {
  return BLEND_MODES[str(value) ?? ""];
}

interface BackgroundLayer {
  readonly image: string;
  readonly size?: string;
  readonly position?: string;
  readonly blend: string;
}

/** A contract background image (`background_image`) as a background layer. */
function imageLayer(value: unknown): BackgroundLayer | undefined {
  const background = obj(value);
  const url = str(background?.image_url);
  if (url === undefined) return undefined;
  const mode = str(background?.content_mode);
  const scale = obj(background?.scale);
  const [ax, ay] = unitPoint(background?.anchor, "top_start");
  return {
    image: `url(${JSON.stringify(url)})`,
    size:
      mode === "fill"
        ? "cover"
        : mode === "fit"
          ? "contain"
          : `${round((num(scale?.x) ?? 1) * 100)}% ${round((num(scale?.y) ?? 1) * 100)}%`,
    position: `${ax * 100}% ${ay * 100}%`,
    blend: "normal",
  };
}

/** `background_overlays` as background layers, back to front. */
function overlayLayers(value: unknown): BackgroundLayer[] {
  const layers: BackgroundLayer[] = [];
  for (const entry of Array.isArray(value) ? value : []) {
    const overlay = obj(entry);
    const opacity = Math.max(0, Math.min(1, num(overlay?.opacity) ?? 1));
    const image =
      cssGradient(overlay?.gradient, opacity) ??
      ((color) => (color === undefined ? undefined : `linear-gradient(${color}, ${color})`))(cssColor(overlay?.color, opacity));
    if (image !== undefined) layers.push({ image, blend: BLEND_MODES[str(overlay?.blend_mode) ?? ""] ?? "normal" });
  }
  return layers;
}

/** A base color and background layers (back to front) as CSS backgrounds. */
function layersCss(color: string | undefined, layers: readonly BackgroundLayer[]): Style {
  const css: Style = {};
  if (color !== undefined) css.backgroundColor = color;
  if (layers.length > 0) {
    // CSS paints the first layer on top; the contract lists them back to front.
    const ordered = [...layers].reverse();
    css.backgroundImage = ordered.map((layer) => layer.image).join(", ");
    css.backgroundSize = ordered.map((layer) => layer.size ?? "100% 100%").join(", ");
    css.backgroundPosition = ordered.map((layer) => layer.position ?? "0% 0%").join(", ");
    css.backgroundRepeat = "no-repeat";
    if (ordered.some((layer) => layer.blend !== "normal")) {
      css.backgroundBlendMode = ordered.map((layer) => layer.blend).join(", ");
      css.isolation = "isolate";
    }
  }
  return css;
}

/**
 * The paint of a Flutter `BoxDecoration` (contract 2.0 `container`), back to
 * front: the fill (`gradient` when it has stops, else `color`: "If this is
 * specified, color has no effect"), then `image`, then `overlays`. No shape and
 * no clip; the caller adds them.
 */
export function boxPaintCss(paint: { color?: unknown; gradient?: unknown; image?: unknown; overlays?: unknown }): Style {
  const gradient = cssGradient(paint.gradient);
  const layers: BackgroundLayer[] = [];
  if (gradient !== undefined) layers.push({ image: gradient, blend: "normal" });
  const image = imageLayer(paint.image);
  if (image !== undefined) layers.push(image);
  layers.push(...overlayLayers(paint.overlays));
  return layersCss(gradient === undefined ? cssColor(paint.color) : undefined, layers);
}

/**
 * The layered background of `fioCoreShapedBackground`: color, gradient,
 * background image and overlays, back to front, clipped to the shape (capsule,
 * otherwise a rounded rectangle). `image` and `overlays` are honored only with
 * `options.image` (section 3.8). The contract 2.0 `container` paints with
 * `boxPaintCss` instead.
 */
export function backgroundCss(
  data: Readonly<Record<string, unknown>>,
  options: { cornerRadius: number; image: boolean; defaultShape?: "capsule" },
): Style {
  const layers: BackgroundLayer[] = [];
  const gradient = cssGradient(data.gradient);
  if (gradient !== undefined) layers.push({ image: gradient, blend: "normal" });

  if (options.image) {
    const image = imageLayer(data.background_image);
    if (image !== undefined) layers.push(image);
    layers.push(...overlayLayers(data.background_overlays));
  }

  const css: Style = layersCss(cssColor(data.background_color), layers);
  const shape = str(data.shape) ?? options.defaultShape;
  css.borderRadius = shape === "capsule" ? 9999 : (num(data.corner_radius) ?? options.cornerRadius);
  css.overflow = "hidden";
  return css;
}

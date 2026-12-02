import type { BlockRenderer } from "../block-renderer.ts";
import type { Data } from "../block-data.ts";
import { sizeOf } from "../layout/fill.ts";
import { withinParent } from "../layout/parent.ts";
import { box } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import { percent } from "../layout/units.ts";
import type { BoxPart, ImagePart, RenderPart, Style } from "../render-tree.ts";
import { alignmentOf, cssBlendMode, cssColor } from "../style.ts";
import { num, obj, str } from "../values.ts";

/**
 * Contract 2.0 `image`, following Flutter `Image.network` / `RenderImage`: constraints =
 * `BoxConstraints.tightFor(size).enforce(parent)`. The web preview lays out statically, so no
 * picture ever loads in the layout model and the frame is always `constraints.smallest`: `size` on
 * each axis set, else 0 (0 × 0 when loose without `size`), clamped by a bounded parent, forced by a
 * tight one (`renderBlock`), the share in `expanded` / `flexible`; never greedy, never a flex child.
 * No spinner. With a usable `image_url` the DOM still draws the picture in an absolutely placed
 * clip layer (it never sizes the frame): placed by `fit` (`pictureCss`) and `alignment_geometry`
 * (default center), repeated by `repeat`, filtered by `color` / `color_blend_mode` (`imageTint`),
 * at `opacity`, `pixelated` with `filter_quality: none`, clipped by `shape` / `corner_radius`.
 * start / end follow the layout direction and `match_text_direction` mirrors the picture in a
 * right-to-left layout: both versions are drawn side by side in a left-to-right strip inside the
 * clip layer, which shows its left half in a left-to-right layout and its right half in a
 * right-to-left one. `semantic_label` is the `alt` text, `exclude_from_semantics` hides the picture.
 * `scale` is a density descriptor (`srcset` / `image-set`), so the picture is drawn at its pixels /
 * scale; `gapless_playback` and `is_anti_alias` change nothing on web; the deprecated common keys
 * are ignored.
 */
export const imageRenderer: BlockRenderer = {
  type: "image",
  // Flutter `RenderImage`: never greedy (its size comes from `size`, the picture, or the smallest); no baseline.
  layout: { hasNoBaseline: () => true },
  render(data, context, fill) {
    const size = sizeOf(data);
    const frame = { width: Math.max(0, size.width ?? 0), height: Math.max(0, size.height ?? 0) };
    const css: Style = { ...withinParent(sizing(fill, context, frame), context), position: "relative" };
    const url = imageUrl(data);
    if (url === undefined) return box(css);

    const { h, v } = alignmentOf(data.alignment_geometry);
    const x = h === "start" ? 0 : h === "end" ? 1 : 0.5;
    const y = v === "top" ? 0 : v === "bottom" ? 1 : 0.5;
    const label = str(data.semantic_label);
    const semantics: Semantics = data.exclude_from_semantics === true ? { hidden: true } : label === undefined ? {} : { label };
    const opacity = num(data.opacity);
    const clip: Style = {
      position: "absolute",
      inset: 0,
      overflow: "hidden",
      pointerEvents: "none",
      ...imageClip(data),
      ...(opacity === undefined || opacity >= 1 ? {} : { opacity: Math.max(0, opacity) }),
    };
    const pictureBox: Style = { isolation: "isolate", containerType: "size" };
    const mirrored = data.match_text_direction === true;
    if (!mirrored && x === 0.5) return box(css, [box({ ...clip, ...pictureBox }, pictureLayers(url, data, x, y, semantics))]);

    const half = (inner: number, flip: boolean, own: Semantics): BoxPart =>
      box(
        { position: "relative", flexShrink: 0, width: "50%", height: "100%", overflow: "hidden", ...pictureBox, ...(flip ? { transform: "scaleX(-1)" } : {}) },
        pictureLayers(url, data, inner, y, own),
      );
    return box(css, [
      box({ ...clip, display: "flex", justifyContent: "flex-start" }, [
        box({ display: "flex", direction: "ltr", flexShrink: 0, width: "200%", height: "100%" }, [
          half(x, false, semantics),
          // The right-to-left version: the alignment resolved for that direction, or mirrored as a whole.
          half(mirrored ? x : 1 - x, mirrored, { hidden: true }),
        ]),
      ]),
    ]);
  },
};

/** How assistive technology sees a picture: its `alt` text, or hidden. */
interface Semantics {
  readonly label?: string;
  readonly hidden?: true;
}

/**
 * The WHATWG `URL` constructor, which every runtime the renderer targets has (browsers, Node, Deno,
 * Bun). The core compiles without the DOM and Node type libraries, so it declares only what it uses.
 */
declare const URL: new (url: string) => unknown;

/** `image_url` when it parses as an absolute URL. */
function imageUrl(data: Data): string | undefined {
  const url = str(data.image_url);
  if (url === undefined) return undefined;
  try {
    new URL(url);
    return url;
  } catch {
    return undefined;
  }
}

type BoxFit = "fill" | "contain" | "cover" | "fit_width" | "fit_height" | "none" | "scale_down";
const BOX_FITS: readonly string[] = ["fill", "contain", "cover", "fit_width", "fit_height", "none", "scale_down"];

/** Flutter `fit`; absent, the 1.x `content_mode` alias (`fill` = cover, `fit` = contain), else `scale_down`. */
function imageFit(data: Data): BoxFit {
  const fit = str(data.fit);
  if (fit !== undefined) return BOX_FITS.includes(fit) ? (fit as BoxFit) : "scale_down";
  const mode = str(data.content_mode);
  return mode === "fill" ? "cover" : mode === "fit" ? "contain" : "scale_down";
}

const OBJECT_FIT: Readonly<Partial<Record<BoxFit, Style["objectFit"]>>> = { fill: "fill", contain: "contain", cover: "cover", none: "none", scale_down: "scale-down" };
/** `fit` as a `background-size` (a repeated picture). `scale_down` has no CSS equivalent: drawn at its natural size. */
const BACKGROUND_SIZE: Readonly<Record<BoxFit, string>> = {
  fill: "100% 100%",
  contain: "contain",
  cover: "cover",
  fit_width: "100% auto",
  fit_height: "auto 100%",
  none: "auto",
  scale_down: "auto",
};
const BACKGROUND_REPEAT: Readonly<Partial<Record<string, string>>> = { repeat: "repeat", repeat_x: "repeat-x", repeat_y: "repeat-y" };

/**
 * Where a picture is drawn in its layer (Flutter `paintImage`: the destination rect by `fit`, placed
 * at the alignment `x` / `y`, 0 = start / top, 1 = end / bottom). `fit_width` / `fit_height` are
 * computed: the full width (height) of the layer, the other side in ratio, offset by the alignment
 * (`top: y%` then `translateY(-y%)`); the other fits are `object-fit`. `repeat` paints a background.
 */
function pictureCss(fit: BoxFit, x: number, y: number, repeat: string | undefined, pixelated: boolean): Style {
  const rendering: Style = pixelated ? { imageRendering: "pixelated" } : {};
  if (repeat !== undefined) {
    return {
      position: "absolute",
      inset: 0,
      backgroundRepeat: repeat,
      backgroundSize: BACKGROUND_SIZE[fit],
      backgroundPosition: `${percent(x)} ${percent(y)}`,
      ...rendering,
    };
  }
  const base: Style = { position: "absolute", display: "block", maxWidth: "none", ...rendering };
  if (fit === "fit_width") return { ...base, left: 0, width: "100%", height: "auto", top: percent(y), transform: `translateY(-${percent(y)})` };
  if (fit === "fit_height") return { ...base, top: 0, height: "100%", width: "auto", left: percent(x), transform: `translateX(-${percent(x)})` };
  return { ...base, inset: 0, width: "100%", height: "100%", objectFit: OBJECT_FIT[fit], objectPosition: `${percent(x)} ${percent(y)}` };
}

/** A color layer over (or `under`) the picture, blended with `blend`. */
interface TintLayer {
  readonly color: string;
  readonly blend?: string;
  readonly under?: boolean;
}

/**
 * Flutter `color` + `colorBlendMode` (default `src_in`) as CSS: `opacity` of the picture itself and
 * an optional color layer, a silhouette of the picture in the color (drawn over it, or `under` it),
 * blended with `blend` (`mix-blend-mode`). `src_in` (also `src`): only the silhouette shows;
 * `dst_in`: the picture at the color's alpha; `clear`: nothing; `dst`: the picture; `xor`: the
 * picture at 1 − the color's alpha; `dst_over`: the silhouette under the picture; `src_over`,
 * `src_atop`, `normal`: the silhouette over it; the other blend modes blend it over the picture.
 * Exact for `src_in`, `dst_in`, `dst` and `clear`; the others are exact where the picture is opaque.
 * `foreground_color` (1.x) stands for `color` with `src_in` when `color` is absent.
 */
function imageTint(data: Data): { opacity?: number; layer?: TintLayer } {
  const legacy = data.color === undefined;
  const color = cssColor(legacy ? data.foreground_color : data.color);
  if (color === undefined) return {};
  const alpha = Math.max(0, Math.min(1, num(obj(legacy ? data.foreground_color : data.color)?.alpha) ?? 1));
  const mode = legacy ? "src_in" : (str(data.color_blend_mode) ?? "src_in");
  switch (mode) {
    case "clear":
      return { opacity: 0 };
    case "dst":
      return {};
    case "dst_in":
      return { opacity: alpha };
    case "xor":
      return { opacity: Math.round((1 - alpha) * 1000) / 1000 };
    case "dst_over":
      return { layer: { color, under: true } };
    case "src_over":
    case "src_atop":
    case "normal":
      return { layer: { color } };
    default: {
      const blend = cssBlendMode(mode);
      return blend === undefined ? { opacity: 0, layer: { color } } : { layer: { color, blend } };
    }
  }
}

/**
 * The layers of one picture box: the picture and its color layer. The color layer is a silhouette:
 * the picture drawn one box width to the left, then a `drop-shadow` in the color offset by the box
 * width (`100cqw` of the picture box, a size container) back over the box, so the silhouette follows
 * `object-fit` exactly; the original is clipped away.
 */
function pictureLayers(src: string, data: Data, x: number, y: number, semantics: Semantics): RenderPart[] {
  const repeat = BACKGROUND_REPEAT[str(data.repeat) ?? ""];
  const style = pictureCss(imageFit(data), x, y, repeat, data.filter_quality === "none");
  const scale = num(data.scale);
  const density = scale !== undefined && scale > 0 && scale !== 1 ? scale : undefined;
  const source = density === undefined ? `url(${JSON.stringify(src)})` : `image-set(url(${JSON.stringify(src)}) ${density}x)`;
  const painted: Style = repeat === undefined ? style : { ...style, backgroundImage: source };
  const part = (extra: Style, own: Semantics): ImagePart => ({
    kind: "image",
    src,
    style: { ...painted, ...extra },
    ...(own.label === undefined ? {} : { label: own.label }),
    ...(own.hidden === true ? { hidden: true } : {}),
    ...(repeat === undefined ? {} : { background: true }),
    ...(density === undefined ? {} : { scale: density }),
  });
  const tint = imageTint(data);
  const picture = part(tint.opacity === undefined ? {} : { opacity: tint.opacity }, semantics);
  if (tint.layer === undefined) return [picture];
  const layer: BoxPart = {
    ...box(
      {
        position: "absolute",
        top: 0,
        left: "-100%",
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        filter: `drop-shadow(100cqw 0 0 ${tint.layer.color})`,
        ...(tint.layer.blend === undefined ? {} : { mixBlendMode: tint.layer.blend as Style["mixBlendMode"] }),
      },
      [part({}, { hidden: true })],
    ),
    imageTint: true,
  };
  return tint.layer.under === true ? [layer, picture] : [picture, layer];
}

/** The clip of an `image` box: `circle` (diameter = the shorter side, centered), `capsule`, or `corner_radius` (rect). */
function imageClip(data: Data): Style {
  const shape = str(data.shape);
  if (shape === "circle") return { clipPath: "circle(closest-side at 50% 50%)" };
  if (shape === "capsule") return { borderRadius: 9999 };
  const radius = Math.max(0, num(data.corner_radius) ?? 0);
  return radius > 0 ? { borderRadius: radius } : {};
}

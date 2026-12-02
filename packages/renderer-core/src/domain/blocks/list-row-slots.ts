import { dataOf } from "../block-data.ts";
import type { Data } from "../block-data.ts";
import type { Layout } from "../block-renderer.ts";
import { sizeOf } from "../layout/fill.ts";
import { atLeastZero } from "../layout/metrics.ts";
import { box, slot } from "../layout/parts.ts";
import { withSlotDefaults } from "./slot-defaults.ts";
import type { RenderPart, SlotDefaults, Style } from "../render-tree.ts";
import { alignmentOf, flexAlign } from "../style.ts";
import { num, obj } from "../values.ts";

/**
 * The slot geometry of a `list_row` (Flutter `_RenderListTile`), ported from the Fractal composer's
 * render model (`layout.ts`): how tall a title / subtitle is estimated to be, a `*_dimension` slot
 * box, and where a leading / trailing sits vertically.
 */

/**
 * The web font's vertical metrics (SF, the `-apple-system` font of the measuring Mac), in em, for the
 * static estimate of a text slot's height and baseline in a two- / three-line row (D23).
 */
const FONT_ASCENT = 0.952;
const FONT_DESCENT = 0.241;

export const round2 = (value: number): number => Math.round(value * 100) / 100;

/** A title / subtitle's estimated extent: its height and the distance from its top to its baseline. */
export interface SlotExtent {
  readonly height: number;
  readonly baseline: number;
}

/**
 * The estimated height and baseline of a title / subtitle (D23): a `text` as one line of its style
 * over the tile's default (`font_size` × `height`, the font's metrics), a block of known height (a
 * sized `container`, an `icon`, ...) with its bottom as the baseline (Flutter: a box without a
 * baseline uses its height; its length from `Layout.fixedMain`), a `*_dimension` box its constant;
 * anything else 0.
 */
export function slotExtent(block: unknown, textDefaults: Data, layout: Layout, boxHeight?: number): SlotExtent {
  if (boxHeight !== undefined) return { height: boxHeight, baseline: boxHeight };
  const node = dataOf(block);
  if (node === undefined) return { height: 0, baseline: 0 };
  if (node.type === "text") {
    const style = obj(withSlotDefaults("text", node.data, { text: textDefaults, icon: {} }).style) ?? {};
    const font = (num(style.font_size) ?? 14) * (num(obj(node.data.config)?.text_scaler) ?? 1);
    const factor = num(style.height);
    const extra = num(style.line_height);
    const glyphs = font * (FONT_ASCENT + FONT_DESCENT);
    const line = factor !== undefined && factor > 0 ? font * factor : extra !== undefined ? font * 1.2 + Math.max(0, extra - font) : glyphs;
    return { height: sizeOf(node.data).height ?? line, baseline: (line - glyphs) / 2 + font * FONT_ASCENT };
  }
  const height = layout.fixedMain(block, "v") ?? 0;
  return { height, baseline: height };
}

/** A `*_dimension` (D14): the constant per axis given, and the slot box's flex alignment on each axis. */
export interface SlotDimension {
  readonly w?: number;
  readonly h?: number;
  readonly x: string;
  readonly y: string;
}

/** A `*_dimension` (D14): the constant per axis given, and the alignment (`max_width`'s horizontal part, `max_height`'s vertical part; absent = center). */
export function slotDimension(value: unknown): SlotDimension {
  const dimension = obj(value);
  const width = obj(dimension?.max_width);
  const height = obj(dimension?.max_height);
  return {
    w: atLeastZero(width?.constant),
    h: atLeastZero(height?.constant),
    x: flexAlign(alignmentOf(width?.alignment).h),
    y: flexAlign(alignmentOf(height?.alignment).v),
  };
}

/** A title / subtitle: a tight width; with a dimension, a slot box of the constants, the block loose inside. */
export function textSlot(key: string, dim: SlotDimension, defaults: SlotDefaults, extra: Style = {}): RenderPart {
  if (dim.w === undefined && dim.h === undefined) {
    const part = slot(key, { axis: "v", tightW: true, hugH: true, slotDefaults: defaults });
    return Object.keys(extra).length === 0 ? part : box({ display: "flex", flexDirection: "column", ...extra }, [part]);
  }
  return box(
    {
      flex: "0 0 auto",
      display: "flex",
      flexDirection: "column",
      alignItems: dim.x,
      justifyContent: dim.y,
      width: dim.w ?? "100%",
      maxWidth: "100%",
      ...(dim.h === undefined ? {} : { height: dim.h }),
      ...extra,
    },
    [slot(key, { axis: "v", ...(dim.h === undefined ? { hugH: true } : { capH: "100%" }), capW: "100%", slotDefaults: defaults })],
  );
}

/** A leading / trailing's vertical placement: its wrapper's `align-self` and its slot box's own offset. */
export interface SidePlacement {
  readonly self: string;
  readonly own: Style;
}

/** The tile facts a leading / trailing is placed by. */
export interface SideRow {
  /** `title_alignment` (or the deprecated `content_alignment`); absent = `three_line`. */
  readonly alignment: string;
  readonly three: boolean;
  /** The tile's (estimated) height, without `content_padding`. */
  readonly tileHeight: number;
  /** `min_vertical_padding`. */
  readonly padding: number;
}

/** Where a leading / trailing sits vertically (Flutter `ListTileTitleAlignment._yOffsetFor`). */
export function tileSlotPlacement(row: SideRow, leading: boolean, childHeight: number | undefined): SidePlacement {
  const { alignment, three, tileHeight, padding } = row;
  const top = (offset: number): SidePlacement => ({ self: "flex-start", own: { marginTop: round2(offset) } });
  const center: SidePlacement = { self: "center", own: { transform: "translateY(-50%)" } };
  switch (alignment === "three_line" ? (three ? "top" : "center") : alignment) {
    case "top":
      return top(padding);
    case "bottom":
      return { self: "flex-end", own: { transform: `translateY(calc(-100% - ${String(padding)}px))` } };
    case "title_height":
      // The 72 threshold is read from the estimated height (D23).
      if (tileHeight > 72) return top(16);
      return leading && childHeight !== undefined ? top(Math.min((tileHeight - childHeight) / 2, 16)) : center;
    default:
      return center;
  }
}

import type { Data } from "../block-data.ts";
import type { BlockRenderer, Layout } from "../block-renderer.ts";
import { cornerRadiiCss } from "../layout/corners.ts";
import { atLeastZero, nonNegative } from "../layout/metrics.ts";
import { discLayer } from "../layout/paint.ts";
import { withinParent } from "../layout/parent.ts";
import { box, slot } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { BoxPart, RenderPart, SlotDefaults, Style } from "../render-tree.ts";
import { cssColor, paddingCss, resolveEdges } from "../style.ts";
import type { Edges } from "../style.ts";
import { obj, str } from "../values.ts";
import { M3, inkOf } from "./material.ts";
import type { Ink } from "./material.ts";
import { round2, slotDimension, slotExtent, textSlot, tileSlotPlacement } from "./list-row-slots.ts";
import type { SideRow } from "./list-row-slots.ts";

/** `visual_density` steps (Flutter `VisualDensity`, both axes): absent = `standard` on all three (D16). */
const DENSITY_STEPS: Partial<Record<string, number>> = { standard: 0, comfortable: -1, compact: -2 };
/** `ThemeData.disabledColor` (`Colors.black38`). */
const LIST_TILE_DISABLED: Ink = { color: "#000000", alpha: 0.38 };
/** `ThemeData.highlightColor` (pressed) and the `InkWell` hover color (D17). */
const LIST_TILE_PRESSED: Ink = { color: "#BCBCBC", alpha: 0.4 };
const LIST_TILE_HOVERED: Ink = { color: "#000000", alpha: 0.04 };

/**
 * Contract 2.0 `list_row`, following Flutter `ListTile` with the Material 3 `_LisTileDefaultsM3` (S32
 * with its verified defaults, source corrections and D14–D23). Two boxes: the frame (the block: tile
 * fill, overlays, semantics) and, inside it, the inner box carrying `content_padding` (default start
 * 16, end 24; S10 anchors, `all` once) around the slots, laid out as `_RenderListTile`:
 *
 * - Width: fills a bounded width, 0 wide on an unbounded one (D4). Not a flex child.
 * - Leading / trailing: in 0-tall wrappers, so they never grow the height; loose up to the inner
 *   width (`100cqw`), capped at 56 tall (dense 48) + 4 × the density step (`capH`). The leading, the
 *   title area and the trailing gap share one shrinking lane, so the trailing ends at the inner end
 *   even when the slots overflow (they may overlap). The title starts at max(`min_leading_width` 24, leading
 *   width) + gap (`horizontal_title_gap` 16 + 2 × the density step); the trailing room is
 *   max(trailing width + gap, 32); an absent slot takes no space. They are placed by `title_alignment`
 *   (`content_alignment` the deprecated alias, D15; `tileSlotPlacement`).
 * - Title / subtitle: a tight width (the rest), an unbounded height. Height target = `min_tile_height`
 *   ?? 56 / 72 / 88 (dense 48 / 64 / 76) + 4 × the density step. One line: at least the target, the
 *   title centered with `min_vertical_padding` around it. Two / three lines: the title and subtitle
 *   tops at Flutter's baselines (32 / 52, three-line 28 / 48, dense 28 / 48 and 22 / 42, the subtitle's
 *   + 2 × the density step) minus their estimated baselines, half the overlap apart, in a row exactly
 *   the target tall; "compact" (stacked from `min_vertical_padding`, the content's height) when they do
 *   not fit. The estimates (`slotExtent`) are exact for sized blocks and font-metric based for text (D23).
 * - `*_dimension` (D14): on each axis given, a slot box of the constant (the leading / trailing height
 *   at most the cap), the block loose inside it (`capW` / `capH`), placed by the alignment.
 * - Colors (D19, `slotDefaults`): a slot `text` takes the tile's style for each field it leaves out
 *   (title bodyLarge 16 / 1.5 / 0.5 `#1D1B20`, subtitle bodyMedium 14 / 1.43 / 0.25 `#49454F`, leading
 *   / trailing labelSmall 11 / w500 / 1.45 / 0.5 `#49454F`; dense title 13, subtitle 12), an `icon` /
 *   `icon_button` without a color the icon color (`#49454F`). `text_color` / `icon_color` while enabled
 *   and not selected; `selected_color` (`#6750A4`) while selected; `#000000` at 38% while disabled.
 * - Paint: the fill (`tile_color`, `selected_tile_color` while selected) in `shape` (`rect` by
 *   `corner_radius`, default 0; `capsule`; `circle`) → the overlays (pressed `#BCBCBC` at 40%, hover
 *   `#000000` at 4% on web, D17; only with an `on_tap` while enabled, clipped to the shape) → the slots.
 * - Semantics (D18): a button only with an `on_tap` (disabled: `aria-disabled`); the row is then one
 *   press and hover group (`searchBar`). Posting the tap is the host's job.
 *
 * The other common keys are ignored (D15).
 */
export const listRowRenderer: BlockRenderer = {
  type: "list_row",
  // Flutter `ListTile`: fills a bounded width (0 wide on an unbounded one), hugs its height (S32).
  layout: { fill: () => ({ w: true, h: false }) },
  render(data, context, _fill, layout) {
    const tile = tileOf(data);
    const { area, tileHeight, fixed } = titleArea(data, tile, layout);
    const row: SideRow = { alignment: tile.alignment, three: tile.three, tileHeight, padding: tile.vPad };
    const leadingPart = side(data, tile, row, true, layout);
    const trailingPart = side(data, tile, row, false, layout);

    // The leading, the title area and the trailing room's gap share one lane that shrinks to the
    // inner width less the trailing: the trailing ends at the inner end and the title starts at
    // leading + gap even when the slots overflow (they may overlap, lt 1612–1680).
    const front = box(
      { flex: "1 1 0px", minWidth: 0, display: "flex", flexDirection: "row" },
      [...(leadingPart === undefined ? [] : [leadingPart]), area, ...(trailingPart === undefined ? [] : [box({ flex: "0 0 auto", width: tile.gap })])],
    );
    const pads = tile.padding.top + tile.padding.bottom;
    const inner = box(
      {
        boxSizing: "border-box",
        flex: "0 0 auto",
        display: "flex",
        flexDirection: "row",
        // The width reference (`100cqw`) of the leading / trailing caps.
        containerType: "inline-size",
        ...paddingCss(tile.padding),
        ...(fixed ? { height: tile.target + pads } : tile.hasSubtitle ? {} : { minHeight: tile.target + pads }),
      },
      [front, ...(trailingPart === undefined ? [] : [trailingPart])],
    );

    // Paint and semantics.
    const tapped = (Array.isArray(data.events) ? data.events : []).some((event) => obj(event)?.event_type === "on_tap");
    const interactive = tapped && tile.enabled;
    const shape = str(data.shape) ?? "rect";
    const circle = shape === "circle";
    const radii = circle ? {} : cornerRadiiCss(data, shape === "capsule" ? "capsule" : "rect");
    const fillColor = cssColor(tile.selected ? data.selected_tile_color : data.tile_color);
    const placed = withinParent(sizing({ w: true, h: false }, context), context);
    return {
      ...box(
        {
          // An unbounded width: the row is 0 wide (D4).
          ...(context.hugW === true ? { ...placed, width: 0 } : placed),
          boxSizing: "border-box",
          position: "relative",
          isolation: "isolate",
          display: "flex",
          flexDirection: "column",
          ...radii,
          ...(fillColor === undefined || circle ? {} : { backgroundColor: fillColor }),
        },
        [
          ...(circle && fillColor !== undefined ? [discLayer({ backgroundColor: fillColor }, true)] : []),
          ...(interactive ? [stateLayer(LIST_TILE_PRESSED, "pressed", circle, radii), stateLayer(LIST_TILE_HOVERED, "hovered", circle, radii)] : []),
          inner,
        ],
      ),
      ...(tapped ? { role: "button" as const } : {}),
      ...(tapped && !tile.enabled ? { ariaDisabled: true as const } : {}),
      ...(interactive ? { pressable: true as const, searchBar: true as const } : {}),
    };
  },
};

/** The row's metrics and the defaults its slots take, read once from its data. */
interface Tile {
  readonly enabled: boolean;
  readonly selected: boolean;
  readonly dense: boolean;
  /** The `visual_density` step. */
  readonly step: number;
  readonly three: boolean;
  readonly hasSubtitle: boolean;
  /** The height target, without `content_padding`. */
  readonly target: number;
  /** The leading / trailing height cap. */
  readonly cap: number;
  /** `horizontal_title_gap` plus the density step. */
  readonly gap: number;
  /** `min_vertical_padding`. */
  readonly vPad: number;
  readonly minLeading: number;
  readonly padding: Edges;
  readonly alignment: string;
  readonly title: SlotDefaults;
  readonly subtitle: SlotDefaults;
  readonly sideSlots: SlotDefaults;
  /** The title / subtitle default text styles, which their size estimates read. */
  readonly titleText: Data;
  readonly subtitleText: Data;
}

function tileOf(data: Data): Tile {
  const enabled = data.is_enabled !== false;
  const selected = data.is_selected === true;
  const dense = data.dense === true;
  const step = DENSITY_STEPS[str(data.visual_density) ?? "standard"] ?? 0;
  const three = data.is_three_line === true;
  const hasSubtitle = data.subtitle_block !== undefined;

  // Colors (D19): disabled > selected > enabled; a slot block's own color wins.
  const selectedInk = inkOf(data.selected_color) ?? M3.primary;
  const textInk = (fallback: Ink): Ink => (!enabled ? LIST_TILE_DISABLED : selected ? selectedInk : (inkOf(data.text_color) ?? fallback));
  const iconInk = !enabled ? LIST_TILE_DISABLED : selected ? selectedInk : (inkOf(data.icon_color) ?? M3.onSurfaceVariant);
  const titleText: Data = { font_size: dense ? 13 : 16, font_weight: "regular", letter_spacing: 0.5, height: 1.5, foreground_color: textInk(M3.onSurface) };
  const subtitleText: Data = { font_size: dense ? 12 : 14, font_weight: "regular", letter_spacing: 0.25, height: 1.43, foreground_color: textInk(M3.onSurfaceVariant) };
  const sideText: Data = { font_size: 11, font_weight: "medium", letter_spacing: 0.5, height: 1.45, foreground_color: textInk(M3.onSurfaceVariant) };

  return {
    enabled,
    selected,
    dense,
    step,
    three,
    hasSubtitle,
    target: atLeastZero(data.min_tile_height) ?? (three ? (dense ? 76 : 88) : hasSubtitle ? (dense ? 64 : 72) : dense ? 48 : 56) + 4 * step,
    cap: (dense ? 48 : 56) + 4 * step,
    gap: (atLeastZero(data.horizontal_title_gap) ?? 16) + 2 * step,
    vPad: atLeastZero(data.min_vertical_padding) ?? 8,
    minLeading: atLeastZero(data.min_leading_width) ?? 24,
    padding: Array.isArray(data.content_padding) ? nonNegative(resolveEdges(data.content_padding)) : { top: 0, bottom: 0, start: 16, end: 24 },
    alignment: str(data.title_alignment) ?? str(data.content_alignment) ?? "three_line",
    title: { text: titleText, icon: iconInk },
    subtitle: { text: subtitleText, icon: iconInk },
    sideSlots: { text: sideText, icon: iconInk },
    titleText,
    subtitleText,
  };
}

/**
 * The title area and the tile height (without `content_padding`): one line centered in at least the
 * target; two / three lines at Flutter's baselines in exactly the target (`fixed`), or stacked when
 * they do not fit.
 */
function titleArea(data: Data, tile: Tile, layout: Layout): { area: BoxPart; tileHeight: number; fixed: boolean } {
  const { vPad, target, three, dense, step } = tile;
  const titleDim = slotDimension(data.title_dimension);
  const subtitleDim = slotDimension(data.subtitle_dimension);
  const titleSize = slotExtent(data.title_block, tile.titleText, layout, titleDim.h);
  const subtitleSize = slotExtent(data.subtitle_block, tile.subtitleText, layout, subtitleDim.h);
  const titleKids = (extra: Style = {}): RenderPart[] => (data.title_block === undefined ? [] : [textSlot("title_block", titleDim, tile.title, extra)]);
  const subtitleKids = (extra: Style = {}): RenderPart[] => (data.subtitle_block === undefined ? [] : [textSlot("subtitle_block", subtitleDim, tile.subtitle, extra)]);
  const stacked = (self: string, parts: RenderPart[]): BoxPart =>
    box({ flex: "1 1 0px", minWidth: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", alignSelf: self, paddingTop: vPad, paddingBottom: vPad }, parts);

  if (!tile.hasSubtitle) return { area: stacked("center", titleKids()), tileHeight: Math.max(target, titleSize.height + 2 * vPad), fixed: false };

  const titleTarget = (three ? (dense ? 22 : 28) : dense ? 28 : 32) - titleSize.baseline;
  const subtitleTarget = (three ? (dense ? 42 : 48) : dense ? 48 : 52) + 2 * step - subtitleSize.baseline;
  const half = Math.max(titleTarget + titleSize.height - subtitleTarget, 0) / 2;
  const titleY = titleTarget - half;
  const subtitleY = subtitleTarget + half;
  const compact = titleY < vPad || subtitleY + subtitleSize.height + vPad > target;
  if (compact) return { area: stacked("flex-start", [...titleKids(), ...subtitleKids()]), tileHeight: 2 * vPad + titleSize.height + subtitleSize.height, fixed: false };
  const line = (y: number): Style => ({ position: "absolute", top: round2(y), insetInline: 0 });
  return {
    area: box({ flex: "1 1 0px", minWidth: 0, alignSelf: "stretch", position: "relative" }, [...titleKids(line(titleY)), ...subtitleKids(line(subtitleY))]),
    tileHeight: target,
    fixed: true,
  };
}

/** A leading (`start_block`) / trailing (`end_block`): a 0-tall wrapper (it never grows the height) around its slot box. */
function side(data: Data, tile: Tile, row: SideRow, leading: boolean, layout: Layout): BoxPart | undefined {
  const key = leading ? "start_block" : "end_block";
  if (data[key] === undefined) return undefined;
  const { cap, gap } = tile;
  const dim = slotDimension(data[leading ? "start_dimension" : "end_dimension"]);
  const boxHeight = dim.h === undefined ? undefined : Math.min(dim.h, cap);
  const blockHeight = layout.fixedMain(data[key], "v");
  const childHeight = boxHeight ?? (blockHeight === undefined ? undefined : Math.min(cap, blockHeight));
  const { self, own } = tileSlotPlacement(row, leading, childHeight);
  const sized = dim.w !== undefined || dim.h !== undefined;
  const slotBox = box(
    {
      flex: "0 0 auto",
      display: "flex",
      flexDirection: "column",
      ...(sized ? { alignItems: dim.x, justifyContent: dim.y } : {}),
      // D14: the slot box is min(constant, the inner width) wide.
      ...(dim.w === undefined ? {} : { width: dim.w, maxWidth: "100cqw" }),
      ...(boxHeight === undefined ? {} : { height: boxHeight }),
      ...own,
    },
    [
      slot(key, {
        axis: "v",
        // Loose up to the inner width (`100cqw` of the inner box, a size container; lt 1532–1539).
        ...(dim.w === undefined ? { hugW: true, capW: "100cqw" } : { capW: "100%" }),
        ...(boxHeight === undefined ? { hugH: true, capH: cap } : { capH: "100%" }),
        slotDefaults: tile.sideSlots,
      }),
    ],
  );
  return box(
    {
      flex: "0 0 auto",
      height: 0,
      display: "flex",
      flexDirection: "column",
      alignItems: leading ? "flex-start" : "flex-end",
      alignSelf: self,
      ...(leading ? { minWidth: tile.minLeading, marginInlineEnd: gap } : { minWidth: Math.max(0, 32 - gap) }),
    },
    [slotBox],
  );
}

/** A pressed / hovered overlay in the tile's shape, shown by the host while the row is pressed / hovered. */
function stateLayer(ink: Ink, state: "pressed" | "hovered", circle: boolean, radii: Style): BoxPart {
  const base = circle
    ? discLayer({ backgroundColor: cssColor(ink) }, true)
    : box({ position: "absolute", inset: 0, pointerEvents: "none", zIndex: -1, ...radii, backgroundColor: cssColor(ink) });
  return { ...base, style: { ...base.style, opacity: 0 }, stateLayer: true, barLayer: state };
}

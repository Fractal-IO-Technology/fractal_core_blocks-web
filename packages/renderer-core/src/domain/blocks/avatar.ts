import type { BlockRenderer } from "../block-renderer.ts";
import { withinParent } from "../layout/parent.ts";
import { box, icon, text } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { BoxPart, IconPart, ImagePart, RenderPart, Style } from "../render-tree.ts";
import { cssColor } from "../style.ts";
import { pictureCss } from "./image.ts";
import { PLACEHOLDER_GLYPH, RING_WIDTH, avatarSide, avatarView } from "./avatar-view.ts";
import type { AvatarContent, AvatarIndicator, AvatarView } from "./avatar-view.ts";

/**
 * Contract 2.5 `avatar` (odd/tasks/avatar-block.md): a person's picture, initials or placeholder
 * glyph in a circle or a rounded square, with one indicator, from Untitled UI React `Avatar`.
 * Three boxes: the frame is the block's layout box, a square of its side (exact when loose, forced
 * by a tight parent, never greedy); the shape is a centered square of the frame's shorter side that
 * carries the rings and the indicator; the content is the shape inset by the border, clipping the
 * fill, the initials or glyph, the picture and the 0.5 inner line over the picture. A loaded picture
 * replaces the initials or glyph (`pictureHost`), whose transparent pixels show the fill.
 * Everything drawn inside the frame is hidden from assistive technology: the frame is one image
 * named by `semantic_label`, a button with an `on_tap`. The picture never sizes anything; while it
 * loads, and when it fails, the initials or the glyph show. An `avatar_group` gives each of its
 * avatars the group's size and ring (`RenderContext.avatarGroup`).
 */
export const avatarRenderer: BlockRenderer = {
  type: "avatar",
  layout: { fixedMain: (data) => avatarSide(data) },
  render(data, context, fill) {
    const view = avatarView(data, context.avatarGroup);
    return avatarBox(view, withinParent(sizing(fill, context, { width: view.side, height: view.side }), context));
  },
};

/** The 0.5 point line `#000000` at alpha 0.16 along the content edge, and the 1 point ring `#000000` at alpha 0.1 of `show_border`. */
const INNER_LINE = `inset 0 0 0 0.5px ${cssColor({ color: "#000000", alpha: 0.16 })}`;
const BORDER_RING = cssColor({ color: "#000000", alpha: 0.1 });
const WHITE = "rgb(255, 255, 255)";
/** The shape: a centered square of the frame's shorter side (the frame is a size container). */
const SQUARE = "min(100cqw, 100cqh)";

/**
 * The avatar drawn as `view` in the frame `frame` (its CSS placement). `readable` leaves the content
 * readable by assistive technology: the `+N` of an `avatar_group` is read as its text.
 */
export function avatarBox(view: AvatarView, frame: Style, readable = false): BoxPart {
  const shape = box(
    {
      position: "absolute",
      inset: 0,
      margin: "auto",
      boxSizing: "border-box",
      width: SQUARE,
      height: SQUARE,
      borderRadius: view.circle ? "50%" : view.showBorder ? view.radius + 1 : view.radius,
      ...ringShadow(view),
    },
    [content(view, readable), ...indicator(view)],
  );
  return { ...box({ ...frame, position: "relative", boxSizing: "border-box", containerType: "size" }, [shape]), ...semantics(view) };
}

/** The frame's accessibility: a button with an `on_tap`, else an image with a `semantic_label`, else nothing. */
function semantics({ tappable, label }: AvatarView): Pick<BoxPart, "role" | "ariaLabel"> {
  const name = label === undefined ? {} : { ariaLabel: label };
  if (tappable) return { role: "button", ...name };
  return label === undefined ? {} : { role: "img", ...name };
}

/**
 * The one ring of the avatar as a `box-shadow`: the group's 1.5 ring inside a group, which replaces
 * the border ring (the border inset stays), else the border ring; none draws no key.
 */
function ringShadow(view: AvatarView): Pick<Style, "boxShadow"> {
  if (view.groupRing !== undefined) return { boxShadow: `0 0 0 ${RING_WIDTH}px ${view.groupRing}` };
  return view.showBorder && BORDER_RING !== undefined ? { boxShadow: `0 0 0 1px ${BORDER_RING}` } : {};
}

/** The content box: the fill, the initials or glyph, the picture over them, the inner line over the picture. */
function content(view: AvatarView, readable: boolean): BoxPart {
  const parts: RenderPart[] = [
    fallback(view),
    ...(view.picture === undefined ? [] : [picture(view.picture)]),
    box({ position: "absolute", inset: 0, borderRadius: "inherit", boxShadow: INNER_LINE, pointerEvents: "none" }),
  ];
  const layer = box(
    {
      position: "absolute",
      inset: view.showBorder ? view.metrics.borderInset : 0,
      overflow: "hidden",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: view.circle ? "50%" : view.radius,
      backgroundColor: view.fill,
    },
    parts,
  );
  const host = view.picture === undefined ? layer : { ...layer, pictureHost: true as const };
  return readable ? host : { ...host, ariaHidden: true };
}

/** The initials (semi bold, one line, centered) or the glyph (the icon provider draws `person` for a name it does not know). */
function fallback({ content: shown, metrics }: AvatarView): RenderPart {
  return shown.kind === "initials" ? initials(shown, metrics.initialsFont) : glyph(shown, metrics.icon);
}

function initials(shown: Extract<AvatarContent, { kind: "initials" }>, fontSize: number): RenderPart {
  // No letter spacing and no fixed line height, as on iOS and Android.
  return text({ fontSize, fontWeight: 600, letterSpacing: "normal", lineHeight: "normal", color: shown.color, whiteSpace: "nowrap" }, shown.text);
}

function glyph(shown: Extract<AvatarContent, { kind: "glyph" }>, size: number): IconPart {
  const part = icon({ system_name: shown.name, icon_size: size }, { color: shown.color });
  return shown.name === PLACEHOLDER_GLYPH ? part : { ...part, fallback: PLACEHOLDER_GLYPH };
}

/** A picture covering its box, centered, hidden from assistive technology (the frame is named, not the picture), not drawn when it fails. */
function picture(src: string): ImagePart {
  return { kind: "image", src, style: pictureCss("cover", 0.5, 0.5, undefined, false), hidden: true, dropOnError: true };
}

/** A disc `side` wide at the bottom end corner, `outset` past the frame (the bottom-left corner in a right-to-left layout). */
const corner = (outset: number, side: number): Style => ({ position: "absolute", borderRadius: "50%", insetInlineEnd: outset === 0 ? 0 : -outset, insetBlockEnd: outset === 0 ? 0 : -outset, width: side, height: side });
const ring = (width: number, color: string): Style => ({ boxShadow: `0 0 0 ${width}px ${color}` });

/** The indicator at the bottom end corner, none or one (S7), hidden from assistive technology. */
function indicator(view: AvatarView): BoxPart[] {
  return view.indicator === undefined ? [] : [{ ...indicatorBox(view, view.indicator), ariaHidden: true }];
}

function indicatorBox({ metrics, ring: surface, ringWidth }: AvatarView, shown: AvatarIndicator): BoxPart {
  switch (shown.kind) {
    case "status":
      return box({ ...corner(0, metrics.statusDot), ...ring(RING_WIDTH, surface), backgroundColor: shown.color });
    case "verified": {
      const side = metrics.verifiedTick;
      // The seal (`checkmark.seal.fill`, drawn filled and stroked in the blue) with a white check over it.
      const seal: IconPart = { ...icon({ system_name: "checkmark.seal.fill", icon_size: side }, { color: shown.color }), fill: shown.color };
      const check = icon({ system_name: "checkmark", font_weight: "bold", icon_size: Math.round(side * 60) / 100 }, { color: WHITE });
      const over = box({ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }, [check]);
      return box({ ...corner(shown.outset, side), display: "flex" }, [seal, over]);
    }
    case "badge":
      return box({ ...corner(2, metrics.badge), ...ring(ringWidth, surface), overflow: "hidden", backgroundColor: shown.color }, shown.picture === undefined ? [] : [picture(shown.picture)]);
  }
}

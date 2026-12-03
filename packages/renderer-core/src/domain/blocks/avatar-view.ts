import type { Data } from "../block-data.ts";
import { sizeOf } from "../layout/fill.ts";
import { firstEvent } from "../interaction/declared-events.ts";
import type { AvatarGroupSlot } from "../render-tree.ts";
import { colorOr } from "./colors.ts";
import { num, str, url } from "../values.ts";

/**
 * How an `avatar` is resolved (contract 2.5, odd/tasks/avatar-block.md S4 to S8, S15): the named
 * size and its metrics, the content, the shape, the indicator and what assistive technology gets.
 * A key of the wrong type, out of range or outside its enumeration counts as absent, so the block
 * never fails as a whole (S15). `avatar.ts` draws this view; the tap belongs to the interaction layer.
 */

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
export type AvatarGroupSize = AvatarGroupSlot["size"];

/** What one named size fixes, in points. */
export interface AvatarMetrics {
  readonly side: number;
  readonly initialsFont: number;
  /** The placeholder glyph's side. */
  readonly icon: number;
  /** How far `show_border` insets the content on every edge. */
  readonly borderInset: number;
  readonly statusDot: number;
  readonly verifiedTick: number;
  /** The company badge's side. */
  readonly badge: number;
}

/** The size table (S5): from Untitled UI React `Avatar`, commit bff7606. The only place these numbers live. */
export const AVATAR_SIZES: Readonly<Record<AvatarSize, AvatarMetrics>> = {
  xs: { side: 24, initialsFont: 12, icon: 16, borderInset: 1, statusDot: 6, verifiedTick: 10, badge: 8 },
  sm: { side: 32, initialsFont: 14, icon: 20, borderInset: 1, statusDot: 8, verifiedTick: 12, badge: 12 },
  md: { side: 40, initialsFont: 16, icon: 24, borderInset: 1, statusDot: 10, verifiedTick: 14, badge: 14 },
  lg: { side: 48, initialsFont: 18, icon: 28, borderInset: 1.5, statusDot: 12, verifiedTick: 16, badge: 16 },
  xl: { side: 56, initialsFont: 20, icon: 32, borderInset: 2, statusDot: 14, verifiedTick: 18, badge: 18 },
  "2xl": { side: 64, initialsFont: 24, icon: 32, borderInset: 2, statusDot: 16, verifiedTick: 20, badge: 20 },
};

const SIZE_NAMES = Object.keys(AVATAR_SIZES) as readonly AvatarSize[];
export const DEFAULT_AVATAR_SIZE: AvatarSize = "md";

/** The named size `value` spells, else `fallback`; `names` are the sizes the block takes. */
export function sizeNamed<T extends AvatarSize>(value: unknown, names: readonly T[], fallback: T): T {
  return names.find((name) => name === value) ?? fallback;
}

const DEFAULTS = {
  fill: { color: "#F5F5F5" },
  initials: { color: "#737373" },
  glyph: { color: "#A1A1A1" },
  ring: { color: "#FFFFFF" },
  online: { color: "#00C950" },
  offline: { color: "#D4D4D4" },
  verified: { color: "#2B7FFF" },
  badge: { color: "#F9F5FF" },
} as const;

/** A fixed contract color as CSS. */
const paint = (fixed: { readonly color: string }): string => colorOr(undefined, fixed);

/** The 1.5 point ring that separates an indicator from the picture, and the one that separates the avatars of a group. */
export const RING_WIDTH = 1.5;
/** The company badge's ring on `2xl` (Untitled UI). */
const RING_WIDTH_2XL = 1.67;
const DEFAULT_RADIUS = 6;
export const PLACEHOLDER_GLYPH = "person";

/** The indicator at the bottom end corner: at most one (S7). */
export type AvatarIndicator =
  | { readonly kind: "status"; readonly color: string }
  | { readonly kind: "verified"; readonly color: string; readonly outset: number }
  | { readonly kind: "badge"; readonly color: string; readonly picture: string | undefined };

/** What the avatar shows when no picture has loaded (S4). */
export type AvatarContent =
  | { readonly kind: "initials"; readonly text: string; readonly color: string }
  | { readonly kind: "glyph"; readonly name: string; readonly color: string };

export interface AvatarView {
  readonly preset: AvatarSize;
  /** The frame's side in points: the named size's, `size`'s, or the group's. */
  readonly side: number;
  /** The metrics of the named size, scaled by `side` over its own side (`side` itself is the avatar's). */
  readonly metrics: AvatarMetrics;
  readonly circle: boolean;
  /** The corner radius of the content of a `rect` (S6). */
  readonly radius: number;
  readonly fill: string;
  readonly content: AvatarContent;
  /** The loaded picture's URL when `image_url` is usable; it covers `content`. */
  readonly picture: string | undefined;
  readonly showBorder: boolean;
  readonly indicator: AvatarIndicator | undefined;
  /** The ring around the indicator: the surface behind the avatar. */
  readonly ring: string;
  readonly ringWidth: number;
  /** The ring around the avatar's frame when it is in an `avatar_group`: the avatar's only ring, in place of its border ring. */
  readonly groupRing: string | undefined;
  /** `semantic_label`, else absent. */
  readonly label: string | undefined;
  readonly tappable: boolean;
}

/**
 * The frame's side (S5): `size.width`, else `size.height`, the smaller with both, a value of 0 or
 * less counting as absent; absent, the named size's side. An `avatar_group` gives its own.
 */
export function avatarSide(data: Data, group?: AvatarGroupSlot): number {
  const preset = group?.size ?? sizeNamed(data.control_size, SIZE_NAMES, DEFAULT_AVATAR_SIZE);
  if (group !== undefined) return AVATAR_SIZES[preset].side;
  const { width, height } = sizeOf(data);
  const given = [width, height].filter((side): side is number => side !== undefined && side > 0);
  return given.length === 0 ? AVATAR_SIZES[preset].side : Math.min(...given);
}

/** The metrics of `preset` scaled to `side`: every inner metric, never the side itself. */
function scaled(preset: AvatarSize, side: number): AvatarMetrics {
  const base = AVATAR_SIZES[preset];
  const scale = side / base.side;
  return {
    side,
    initialsFont: base.initialsFont * scale,
    icon: base.icon * scale,
    borderInset: base.borderInset * scale,
    statusDot: base.statusDot * scale,
    verifiedTick: base.verifiedTick * scale,
    badge: base.badge * scale,
  };
}

/** Resolves an `avatar`'s `data`; `group` is what an `avatar_group` gives the avatar in its slot. */
export function avatarView(data: Data, group?: AvatarGroupSlot): AvatarView {
  const preset = group?.size ?? sizeNamed(data.control_size, SIZE_NAMES, DEFAULT_AVATAR_SIZE);
  const side = avatarSide(data, group);
  const metrics = scaled(preset, side);
  const picture = url(data.image_url);
  const radius = num(data.corner_radius);
  return {
    preset,
    side,
    metrics,
    circle: data.shape !== "rect",
    radius: radius !== undefined && radius >= 0 ? radius : DEFAULT_RADIUS,
    fill: colorOr(data.background_color, DEFAULTS.fill),
    content: contentOf(data),
    picture,
    showBorder: data.show_border === true,
    indicator: indicatorOf(data, preset),
    ring: colorOr(data.ring_color, DEFAULTS.ring),
    ringWidth: preset === "2xl" ? RING_WIDTH_2XL : RING_WIDTH,
    groupRing: group?.ring,
    label: str(data.semantic_label),
    tappable: firstEvent(data, "on_tap") !== undefined,
  };
}

/** The initials, else the `system_name` glyph, else `person` (S4), in the foreground color else the neutral ink. */
function contentOf(data: Data): AvatarContent {
  const initials = str(data.initials);
  if (initials !== undefined) return { kind: "initials", text: initials, color: colorOr(data.foreground_color, DEFAULTS.initials) };
  return { kind: "glyph", name: str(data.system_name) ?? PLACEHOLDER_GLYPH, color: colorOr(data.foreground_color, DEFAULTS.glyph) };
}

/** `status` wins over `is_verified`, which wins over `badge_image_url` (S7). The tick sits out by 1 on `xs`. */
function indicatorOf(data: Data, preset: AvatarSize): AvatarIndicator | undefined {
  if (data.status === "online" || data.status === "offline") return { kind: "status", color: paint(DEFAULTS[data.status]) };
  if (data.is_verified === true) return { kind: "verified", color: paint(DEFAULTS.verified), outset: preset === "xs" ? 1 : 0 };
  const badge = str(data.badge_image_url);
  return badge === undefined ? undefined : { kind: "badge", color: paint(DEFAULTS.badge), picture: url(badge) };
}

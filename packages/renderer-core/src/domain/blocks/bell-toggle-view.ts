import { cssColor } from "../style.ts";
import { num, str } from "../values.ts";
import type { LooseData } from "../values.ts";

/**
 * How the iOS and Android runtimes resolve a `bell_toggle` (contract `bell_toggle`,
 * fractal_core_blocks-ios JSON-CONTRACT.md section 5), ported from the Fractal composer's
 * `bellToggle.ts`. The strategy draws this view; the tap events belong to the interaction layer.
 */

export interface BellToggleMetrics {
  readonly height: number;
  readonly fontSize: number;
  readonly iconSize: number;
  readonly paddingX: number;
  readonly gap: number;
}

/** `control_size` presets: height, font size, icon size, horizontal padding and gap, in points. */
export const BELL_TOGGLE_SIZES: Readonly<Record<"sm" | "md" | "lg", BellToggleMetrics>> = {
  sm: { height: 36, fontSize: 12.5, iconSize: 14, paddingX: 15, gap: 8 },
  md: { height: 44, fontSize: 13.5, iconSize: 16, paddingX: 19, gap: 9 },
  lg: { height: 52, fontSize: 15, iconSize: 18, paddingX: 23, gap: 10 },
};

/** Contract defaults of the keys that have one. */
export const BELL_TOGGLE_DEFAULTS = {
  off_label: "Notify me",
  on_label: "You'll be notified",
  system_name: "bell",
  foreground_color: { color: "#F5F5F5" },
  background_color: { color: "#27272A" },
  on_foreground_color: { color: "#18181B" },
  on_background_color: { color: "#F5F5F5" },
  control_size: "md",
  is_on: false,
  is_enabled: true,
  count: 0,
  show_badge: true,
  badge_color: { color: "#EF4444" },
  badge_text_color: { color: "#FFFFFF" },
  waves: true,
} as const;

export interface BellToggleView {
  readonly offLabel: string;
  readonly onLabel: string;
  /** The constant accessibility name: `label`, else `off_label`. */
  readonly accessibilityLabel: string;
  readonly systemName: string;
  /** CSS colors: ink and fill at rest, then while on. */
  readonly color: string;
  readonly background: string;
  readonly onColor: string;
  readonly onBackground: string;
  readonly metrics: BellToggleMetrics;
  /**
   * Corner radius in points: `corner_radius`, else half the height, clamped to min(r, h/2, visible
   * width/2) as on iOS and Android (S29). The width term never binds: the narrowest pill (an empty
   * label) is 2 × padding + icon wide, wider than tall at every size; CSS clamps it as well.
   */
  readonly radius: number;
  readonly isOn: boolean;
  readonly enabled: boolean;
  readonly count: number;
  readonly showBadge: boolean;
  readonly badgeColor: string;
  readonly badgeTextColor: string;
  readonly waves: boolean;
}

const D = BELL_TOGGLE_DEFAULTS;

function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/** `value` as a CSS color, else `fallback` (always a valid contract color). */
function color(value: unknown, fallback: { readonly color: string }): string {
  return cssColor(value) ?? cssColor(fallback) ?? fallback.color;
}

/** Resolves a `bell_toggle` `data` object with the contract defaults. */
export function bellToggleView(data: LooseData): BellToggleView {
  const size = str(data.control_size);
  const metrics = size === "sm" || size === "lg" || size === "md" ? BELL_TOGGLE_SIZES[size] : BELL_TOGGLE_SIZES.md;
  const offLabel = text(data.off_label, D.off_label);
  const label = str(data.label);
  const systemName = str(data.system_name);
  return {
    offLabel,
    onLabel: text(data.on_label, D.on_label),
    accessibilityLabel: label ?? offLabel,
    systemName: systemName === undefined || systemName === "" ? D.system_name : systemName,
    color: color(data.foreground_color, D.foreground_color),
    background: color(data.background_color, D.background_color),
    onColor: color(data.on_foreground_color, D.on_foreground_color),
    onBackground: color(data.on_background_color, D.on_background_color),
    metrics,
    radius: Math.min(Math.max(0, num(data.corner_radius) ?? metrics.height / 2), metrics.height / 2),
    isOn: flag(data.is_on, D.is_on),
    enabled: flag(data.is_enabled, D.is_enabled),
    count: Math.max(0, Math.trunc(num(data.count) ?? D.count)),
    showBadge: flag(data.show_badge, D.show_badge),
    badgeColor: color(data.badge_color, D.badge_color),
    badgeTextColor: color(data.badge_text_color, D.badge_text_color),
    waves: flag(data.waves, D.waves),
  };
}

/** The badge text: empty (hidden) at 0, the count up to 9, then `9+`. */
export function badgeText(count: number): string {
  if (count <= 0) return "";
  return count > 9 ? "9+" : String(count);
}

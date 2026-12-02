import type { BlockRenderer } from "../block-renderer.ts";
import { box, icon, text } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { BoxPart, Style } from "../render-tree.ts";
import { badgeText, bellToggleView } from "./bell-toggle-view.ts";
import type { BellToggleView } from "./bell-toggle-view.ts";

/**
 * Contract `bell_toggle`: a pill with a bell glyph and a label, in its off colors and `off_label`, or
 * its on colors and `on_label` with the `count` badge on the bell (`show_badge`). The pill reserves
 * the longer label's width (an invisible sizer) and draws only the visible one at its start. One
 * switch named by `label` else `off_label`, value On/Off (S29); the pills inside carry no role. A
 * disabled toggle is drawn at 55% opacity. Press scale and motion are native only: the web render
 * is static.
 */
export const bellToggleRenderer: BlockRenderer = {
  type: "bell_toggle",
  render(data, context, fill) {
    const view = bellToggleView(data);
    const longer = view.offLabel.length >= view.onLabel.length ? view.offLabel : view.onLabel;
    const root = box({ ...sizing(fill, context), position: "relative", display: "inline-flex", opacity: view.enabled ? 1 : 0.55 }, [
      pill(view, longer, { visibility: "hidden" }),
      pill(view, view.isOn ? view.onLabel : view.offLabel, { position: "absolute", top: 0, left: 0 }),
    ]);
    return {
      ...root,
      role: "switch",
      ariaChecked: view.isOn ? "true" : "false",
      ariaLabel: view.accessibilityLabel,
      ...(view.enabled ? {} : { ariaDisabled: true as const }),
    };
  },
};

/** One pill showing `label`, its bell (with the badge while on) at the start; `style` places it. */
function pill(view: BellToggleView, label: string, style: Style): BoxPart {
  const { height, fontSize, iconSize, paddingX, gap } = view.metrics;
  const ink = view.isOn ? view.onColor : view.color;
  return box(
    {
      display: "flex",
      alignItems: "center",
      gap,
      height,
      padding: `0 ${paddingX}px`,
      borderRadius: view.radius,
      backgroundColor: view.isOn ? view.onBackground : view.background,
      color: ink,
      whiteSpace: "nowrap",
      ...style,
    },
    [
      box({ position: "relative", display: "inline-flex", width: iconSize, height: iconSize }, [
        icon({ system_name: view.systemName }, { size: iconSize, color: ink }),
        ...badge(view),
      ]),
      // No letter spacing and no fixed line height, as on iOS and Android (S29).
      text({ fontSize, fontWeight: 500, letterSpacing: "normal", lineHeight: "normal" }, label),
    ],
  );
}

/** The count badge over the bell's top end, drawn only while on with `show_badge` and a count above 0. */
function badge(view: BellToggleView): BoxPart[] {
  const label = badgeText(view.count);
  if (!view.isOn || !view.showBadge || label === "") return [];
  return [
    box(
      {
        position: "absolute",
        top: -6,
        right: -7,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: 14,
        height: 14,
        padding: "0 3px",
        boxSizing: "border-box",
        borderRadius: 7,
        backgroundColor: view.badgeColor,
      },
      [text({ fontSize: 9.5, fontWeight: 600, lineHeight: 1, color: view.badgeTextColor }, label)],
    ),
  ];
}

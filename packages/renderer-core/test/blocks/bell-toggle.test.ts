import { describe, expect, it } from "vitest";
import { BELL_TOGGLE_SIZES, badgeText, bellToggleView } from "../../src/domain/blocks/bell-toggle-view.ts";
import type { BoxPart, IconPart, TextPart } from "../../src/index.ts";
import { render } from "./render.ts";

/** The hidden sizer pill and the visible pill of a `bell_toggle`. */
const pills = (root: BoxPart): { sizer: BoxPart; visible: BoxPart } => {
  const [sizer, visible] = root.children as [BoxPart, BoxPart];
  return { sizer, visible };
};
/** A pill's bell box (glyph plus badge) and its label. */
const content = (pill: BoxPart): { bell: BoxPart; label: TextPart } => {
  const [bell, label] = pill.children as [BoxPart, TextPart];
  return { bell, label };
};

describe("bell_toggle view", () => {
  it("resolves the contract defaults", () => {
    const view = bellToggleView({});
    expect(view).toMatchObject({
      offLabel: "Notify me",
      onLabel: "You'll be notified",
      accessibilityLabel: "Notify me",
      systemName: "bell",
      color: "rgb(245, 245, 245)",
      background: "rgb(39, 39, 42)",
      metrics: BELL_TOGGLE_SIZES.md,
      radius: 22,
      isOn: false,
      enabled: true,
      count: 0,
      showBadge: true,
    });
  });

  it("names the switch by label, else off_label, and clamps the radius to half the height", () => {
    expect(bellToggleView({ label: "Alerts", off_label: "Off" }).accessibilityLabel).toBe("Alerts");
    expect(bellToggleView({ off_label: "Off" }).accessibilityLabel).toBe("Off");
    expect(bellToggleView({ control_size: "sm", corner_radius: 100 }).radius).toBe(18);
    expect(bellToggleView({ corner_radius: -4 }).radius).toBe(0);
    expect(bellToggleView({ control_size: "xl" }).metrics).toBe(BELL_TOGGLE_SIZES.md);
  });

  it("shows the count up to 9, then 9+, and nothing at 0", () => {
    expect([0, -2, 5, 9, 10, 120].map(badgeText)).toEqual(["", "", "5", "9", "9+", "9+"]);
  });
});

describe("bell_toggle", () => {
  it("is one switch, off, named by off_label, drawing the visible pill over a sizer with the longer label", () => {
    const root = render("bell_toggle");
    expect(root).toMatchObject({ role: "switch", ariaChecked: "false", ariaLabel: "Notify me", style: { position: "relative", display: "inline-flex", opacity: 1 } });
    expect(root.ariaDisabled).toBeUndefined();
    const { sizer, visible } = pills(root);
    expect(sizer.style).toMatchObject({ visibility: "hidden", height: 44, padding: "0 19px", borderRadius: 22 });
    expect(content(sizer).label.runs[0]?.text).toBe("You'll be notified");
    expect(visible.style).toMatchObject({ position: "absolute", top: 0, left: 0, backgroundColor: "rgb(39, 39, 42)", color: "rgb(245, 245, 245)" });
    const { bell, label } = content(visible);
    expect(label.runs[0]?.text).toBe("Notify me");
    expect(bell.children[0] as IconPart).toMatchObject({ kind: "icon", name: "bell", size: 16, color: "rgb(245, 245, 245)" });
  });

  it("draws the on colors and label while on, with the count badge", () => {
    const root = render("bell_toggle", { is_on: true, count: 120, control_size: "lg" });
    expect(root.ariaChecked).toBe("true");
    const { visible } = pills(root);
    expect(visible.style).toMatchObject({ height: 52, backgroundColor: "rgb(245, 245, 245)", color: "rgb(24, 24, 27)" });
    const { bell, label } = content(visible);
    expect(label.runs[0]?.text).toBe("You'll be notified");
    const badge = bell.children[1] as BoxPart;
    expect(badge.style).toMatchObject({ position: "absolute", backgroundColor: "rgb(239, 68, 68)" });
    expect((badge.children[0] as TextPart).runs[0]?.text).toBe("9+");
  });

  it("hides the badge when off, at count 0 or with show_badge false", () => {
    for (const data of [{ count: 5 }, { is_on: true }, { is_on: true, count: 5, show_badge: false }]) {
      expect(content(pills(render("bell_toggle", data)).visible).bell.children).toHaveLength(1);
    }
  });

  it("dims a disabled toggle and marks it disabled", () => {
    const root = render("bell_toggle", { is_enabled: false });
    expect(root).toMatchObject({ ariaDisabled: true, style: { opacity: 0.55 } });
  });
});

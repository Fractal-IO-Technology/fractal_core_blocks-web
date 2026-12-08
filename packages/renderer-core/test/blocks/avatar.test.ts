import { describe, expect, it } from "vitest";
import { AVATAR_SIZES } from "../../src/domain/blocks/avatar-view.ts";
import { ROOT_CONTEXT, defaultRegistry, renderBlock } from "../../src/index.ts";
import type { BoxPart, IconPart, ImagePart, RenderContext, SlotPart, TextPart } from "../../src/index.ts";
import { render } from "./render.ts";

/** The parts of a drawn avatar: the shape layer, its content layer and the indicator over it. */
const shapeOf = (root: BoxPart): BoxPart => root.children[0] as BoxPart;
const contentOf = (root: BoxPart): BoxPart => shapeOf(root).children[0] as BoxPart;
const indicatorOf = (root: BoxPart): BoxPart | undefined => shapeOf(root).children[1] as BoxPart | undefined;
/** What the content layer draws under the picture: the initials or the glyph, then the picture, then the inner line. */
const fallbackOf = (root: BoxPart): TextPart | IconPart => contentOf(root).children[0] as TextPart | IconPart;
const pictureOf = (root: BoxPart): ImagePart | undefined => contentOf(root).children.find((part): part is ImagePart => part.kind === "image");

const SIDES = { xs: 24, sm: 32, md: 40, lg: 48, xl: 56, "2xl": 64 } as const;

describe("avatar: the size table", () => {
  it("fixes the side and every inner metric of each named size (S5)", () => {
    expect(AVATAR_SIZES).toEqual({
      xs: { side: 24, initialsFont: 12, icon: 16, borderInset: 1, statusDot: 6, verifiedTick: 10, badge: 8 },
      sm: { side: 32, initialsFont: 14, icon: 20, borderInset: 1, statusDot: 8, verifiedTick: 12, badge: 12 },
      md: { side: 40, initialsFont: 16, icon: 24, borderInset: 1, statusDot: 10, verifiedTick: 14, badge: 14 },
      lg: { side: 48, initialsFont: 18, icon: 28, borderInset: 1.5, statusDot: 12, verifiedTick: 16, badge: 16 },
      xl: { side: 56, initialsFont: 20, icon: 32, borderInset: 2, statusDot: 14, verifiedTick: 18, badge: 18 },
      "2xl": { side: 64, initialsFont: 24, icon: 32, borderInset: 2, statusDot: 16, verifiedTick: 20, badge: 20 },
    });
  });

  it.each(Object.entries(SIDES))("draws a %s avatar as a square of %i with that size's initials font", (size, side) => {
    const root = render("avatar", { control_size: size, initials: "OR" });
    expect(root.style).toMatchObject({ width: side, height: side });
    expect(fallbackOf(root)).toMatchObject({ kind: "text", style: { fontSize: AVATAR_SIZES[size as keyof typeof AVATAR_SIZES].initialsFont } });
  });

  it("is a 40 point circle without a size (Flutter CircleAvatar)", () => {
    const root = render("avatar");
    expect(root.style).toMatchObject({ width: 40, height: 40, position: "relative" });
    expect(shapeOf(root).style.borderRadius).toBe("50%");
  });

  it("falls back to md for a control_size it does not know, a number, or a size of an avatar_group (S15)", () => {
    for (const control_size of ["3xl", 40, null, {}]) expect(render("avatar", { control_size }).style).toMatchObject({ width: 40, height: 40 });
  });
});

describe("avatar: the common size (S5)", () => {
  it("overrides the side with size.width, else size.height, the smaller of both", () => {
    expect(render("avatar", { size: { width: 72 } }).style).toMatchObject({ width: 72, height: 72 });
    expect(render("avatar", { size: { height: 48 } }).style).toMatchObject({ width: 48, height: 48 });
    expect(render("avatar", { control_size: "sm", size: { width: 56, height: 60 } }).style).toMatchObject({ width: 56, height: 56 });
    expect(render("avatar", { size: { width: 36.5 } }).style).toMatchObject({ width: 36.5, height: 36.5 });
  });

  it("counts a value of 0 or less, or one that is not a number, as absent", () => {
    expect(render("avatar", { control_size: "lg", size: { width: 0 } }).style).toMatchObject({ width: 48, height: 48 });
    expect(render("avatar", { control_size: "lg", size: { width: -5, height: 30 } }).style).toMatchObject({ width: 30, height: 30 });
    expect(render("avatar", { control_size: "lg", size: { width: "wide" } }).style).toMatchObject({ width: 48, height: 48 });
    expect(render("avatar", { control_size: "lg", size: { side: 40 } }).style).toMatchObject({ width: 48, height: 48 });
  });

  it("scales the inner metrics by the side over the named side, not the hairlines, rings or offsets", () => {
    const root = render("avatar", { control_size: "xs", size: { width: 72 }, initials: "OR", show_border: true, status: "online" });
    expect(fallbackOf(root)).toMatchObject({ style: { fontSize: 36 } });
    expect(contentOf(root).style).toMatchObject({ inset: 3 });
    expect(indicatorOf(root)?.style).toMatchObject({ width: 18, height: 18, insetInlineEnd: 0, insetBlockEnd: 0, boxShadow: "0 0 0 1.5px rgb(255, 255, 255)" });
    expect(shapeOf(root).style.boxShadow).toBe("0 0 0 1px rgba(0, 0, 0, 0.1)");
  });
});

describe("avatar: what it shows (S4)", () => {
  it("shows the initials as given, semi bold, in the neutral ink", () => {
    const root = render("avatar", { initials: "or", image_url: "" });
    expect(fallbackOf(root)).toMatchObject({ kind: "text", runs: [{ text: "or" }], style: { fontSize: 16, fontWeight: 600, color: "rgb(115, 115, 115)" } });
    expect(pictureOf(root)).toBeUndefined();
  });

  it("shows the system_name glyph without initials, and person without either", () => {
    expect(fallbackOf(render("avatar", { system_name: "star", initials: "" }))).toMatchObject({ kind: "icon", name: "star", size: 24, color: "rgb(161, 161, 161)" });
    expect(fallbackOf(render("avatar", {}))).toMatchObject({ kind: "icon", name: "person", size: 24 });
    expect(fallbackOf(render("avatar", { system_name: "", control_size: "2xl" }))).toMatchObject({ name: "person", size: 32 });
  });

  it("asks the icon provider for person when it does not know the glyph", () => {
    expect(fallbackOf(render("avatar", { system_name: "star" }))).toMatchObject({ name: "star", fallback: "person" });
    expect(fallbackOf(render("avatar", {}))).not.toHaveProperty("fallback");
  });

  it("draws the loaded picture over the fallback, covering and centered, and hidden from assistive technology", () => {
    const root = render("avatar", { image_url: "https://example.com/a.png", initials: "OR" });
    expect(contentOf(root).children.map((part) => part.kind)).toEqual(["text", "image", "box"]);
    expect(pictureOf(root)).toMatchObject({
      src: "https://example.com/a.png",
      hidden: true,
      style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 50%" },
    });
  });

  it("lets a loaded picture replace the fallback: the content layer is the picture host, only with a picture (S16b)", () => {
    expect(contentOf(render("avatar", { image_url: "https://example.com/a.png", initials: "OR" })).pictureHost).toBe(true);
    expect(contentOf(render("avatar", { image_url: "not a url", initials: "OR" }))).not.toHaveProperty("pictureHost");
    expect(contentOf(render("avatar", { initials: "OR" }))).not.toHaveProperty("pictureHost");
  });

  it("marks its pictures to be dropped when they fail, so no broken image shows (S4, S7)", () => {
    expect(pictureOf(render("avatar", { image_url: "https://example.com/a.png" }))).toMatchObject({ dropOnError: true });
    expect(indicatorOf(render("avatar", { badge_image_url: "https://example.com/logo.png" }))?.children[0]).toMatchObject({ kind: "image", dropOnError: true });
  });

  it("draws no picture for a url that is empty or does not parse (the next content shows)", () => {
    for (const image_url of ["", "not a url", 3]) expect(pictureOf(render("avatar", { image_url, initials: "OR" }))).toBeUndefined();
  });

  it("never lets the picture size the frame", () => {
    expect(render("avatar", { image_url: "https://example.com/a.png" }).style).toMatchObject({ width: 40, height: 40 });
  });

  it("colors the fill and the ink with background_color and foreground_color", () => {
    const root = render("avatar", { initials: "OR", background_color: { color: "#112233" }, foreground_color: { color: "#445566", alpha: 0.5 } });
    expect(contentOf(root).style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(fallbackOf(root)).toMatchObject({ style: { color: "rgba(68, 85, 102, 0.5)" } });
    expect(fallbackOf(render("avatar", { foreground_color: { color: "#445566" } }))).toMatchObject({ color: "rgb(68, 85, 102)" });
  });

  it("fills with #F5F5F5 and draws the 0.5 inner line over the content", () => {
    const content = contentOf(render("avatar"));
    expect(content.style.backgroundColor).toBe("rgb(245, 245, 245)");
    expect(content.children.at(-1)).toMatchObject({ kind: "box", style: { boxShadow: "inset 0 0 0 0.5px rgba(0, 0, 0, 0.16)", pointerEvents: "none" } });
  });
});

describe("avatar: shape and border (S6)", () => {
  it("is a circle, or a rect with corner_radius (default 6)", () => {
    expect(shapeOf(render("avatar", { shape: "circle" })).style.borderRadius).toBe("50%");
    expect(contentOf(render("avatar", { shape: "rect" })).style.borderRadius).toBe(6);
    expect(shapeOf(render("avatar", { shape: "rect" })).style.borderRadius).toBe(6);
    expect(contentOf(render("avatar", { shape: "rect", corner_radius: 0 })).style.borderRadius).toBe(0);
    expect(contentOf(render("avatar", { shape: "rect", corner_radius: 12 })).style.borderRadius).toBe(12);
  });

  it("treats a shape it does not know or a negative radius as absent (S15)", () => {
    expect(shapeOf(render("avatar", { shape: "capsule" })).style.borderRadius).toBe("50%");
    expect(contentOf(render("avatar", { shape: "rect", corner_radius: -1 })).style.borderRadius).toBe(6);
  });

  it("insets the content by the size's border inset and draws a 1 point ring outside the frame, which one more rounds the corners", () => {
    const root = render("avatar", { control_size: "lg", shape: "rect", show_border: true });
    expect(contentOf(root).style).toMatchObject({ inset: 1.5, borderRadius: 6 });
    expect(shapeOf(root).style).toMatchObject({ borderRadius: 7, boxShadow: "0 0 0 1px rgba(0, 0, 0, 0.1)" });
    expect(root.style).toMatchObject({ width: 48, height: 48 });
    expect(contentOf(render("avatar", { show_border: true })).style.inset).toBe(1);
    expect(contentOf(render("avatar", { control_size: "2xl", show_border: true })).style.inset).toBe(2);
    expect(contentOf(render("avatar", { show_border: false })).style.inset).toBe(0);
  });

  it("draws the shape in a centered square of the frame's shorter side", () => {
    const root = render("avatar");
    expect(root.style).toMatchObject({ containerType: "size" });
    expect(shapeOf(root).style).toMatchObject({ position: "absolute", inset: 0, margin: "auto", width: "min(100cqw, 100cqh)", height: "min(100cqw, 100cqh)" });
  });
});

describe("avatar: indicators (S7)", () => {
  it("draws a status dot flush at the bottom end corner, with a 1.5 ring in ring_color", () => {
    const online = indicatorOf(render("avatar", { status: "online" }));
    expect(online?.style).toMatchObject({ position: "absolute", insetInlineEnd: 0, insetBlockEnd: 0, width: 10, height: 10, borderRadius: "50%", backgroundColor: "rgb(0, 201, 80)", boxShadow: "0 0 0 1.5px rgb(255, 255, 255)" });
    expect(indicatorOf(render("avatar", { status: "offline", ring_color: { color: "#0A0A0A" } }))?.style).toMatchObject({ backgroundColor: "rgb(212, 212, 212)", boxShadow: "0 0 0 1.5px rgb(10, 10, 10)" });
    expect(indicatorOf(render("avatar", { status: "online", control_size: "2xl" }))?.style).toMatchObject({ width: 16, height: 16 });
  });

  it("draws the verified tick flush, out by 1 on xs, as the seal symbol filled blue with a white check over it, with no disc and no ring (S16c)", () => {
    const tick = indicatorOf(render("avatar", { is_verified: true }));
    expect(tick?.style).toMatchObject({ insetInlineEnd: 0, insetBlockEnd: 0, width: 14, height: 14 });
    expect(tick?.style.backgroundColor).toBeUndefined();
    expect(tick?.style.boxShadow).toBeUndefined();
    expect(tick?.children[0]).toMatchObject({ kind: "icon", name: "checkmark.seal.fill", size: 14, color: "rgb(43, 127, 255)", fill: "rgb(43, 127, 255)" });
    const check = (tick?.children[1] as BoxPart | undefined)?.children[0];
    expect(check).toMatchObject({ kind: "icon", name: "checkmark", color: "rgb(255, 255, 255)" });
    expect(check).not.toHaveProperty("fill");
    expect(indicatorOf(render("avatar", { is_verified: true, control_size: "xs" }))?.style).toMatchObject({ insetInlineEnd: -1, insetBlockEnd: -1, width: 10, height: 10 });
  });

  it("draws the company badge out by 2 on a #F9F5FF circle with its picture covering it and a 1.5 ring (1.67 on 2xl)", () => {
    const badge = indicatorOf(render("avatar", { badge_image_url: "https://example.com/logo.png" }));
    expect(badge?.style).toMatchObject({ insetInlineEnd: -2, insetBlockEnd: -2, width: 14, height: 14, borderRadius: "50%", backgroundColor: "rgb(249, 245, 255)", boxShadow: "0 0 0 1.5px rgb(255, 255, 255)", overflow: "hidden" });
    expect(badge?.children[0]).toMatchObject({ kind: "image", src: "https://example.com/logo.png", hidden: true, style: { objectFit: "cover" } });
    expect(indicatorOf(render("avatar", { badge_image_url: "https://example.com/logo.png", control_size: "2xl" }))?.style).toMatchObject({ width: 20, boxShadow: "0 0 0 1.67px rgb(255, 255, 255)" });
  });

  it("keeps the badge's fill when its picture is empty or does not parse", () => {
    expect(indicatorOf(render("avatar", { badge_image_url: "" }))).toBeUndefined();
    expect(indicatorOf(render("avatar", { badge_image_url: "not a url" }))?.children).toEqual([]);
  });

  it("draws one indicator: status wins over is_verified, which wins over the badge", () => {
    const all = { badge_image_url: "https://example.com/logo.png", is_verified: true, status: "online" };
    expect(indicatorOf(render("avatar", all))?.style.backgroundColor).toBe("rgb(0, 201, 80)");
    expect(indicatorOf(render("avatar", { ...all, status: undefined }))?.children[0]).toMatchObject({ name: "checkmark.seal.fill" });
    expect(indicatorOf(render("avatar", { ...all, status: undefined, is_verified: false }))?.style.backgroundColor).toBe("rgb(249, 245, 255)");
    expect(shapeOf(render("avatar", all)).children).toHaveLength(2);
  });

  it("treats a status it does not know, a non boolean is_verified and a ring_color that is not a color as absent (S15)", () => {
    expect(indicatorOf(render("avatar", { status: "busy" }))).toBeUndefined();
    expect(indicatorOf(render("avatar", { is_verified: "true" }))).toBeUndefined();
    expect(indicatorOf(render("avatar", { status: "online", ring_color: { color: "#FFFFFF80" } }))?.style.boxShadow).toBe("0 0 0 1.5px rgb(255, 255, 255)");
  });

  it("never changes the frame", () => {
    const plain = render("avatar", { initials: "OR" }).style;
    const decorated = render("avatar", { initials: "OR", status: "online", show_border: true, badge_image_url: "x" }).style;
    expect(decorated).toEqual(plain);
  });
});

describe("avatar: tap and accessibility (S8)", () => {
  it("is one image named by semantic_label, with the content hidden from assistive technology", () => {
    const root = render("avatar", { initials: "OR", status: "online", semantic_label: "Olivia Rhye" });
    expect(root).toMatchObject({ role: "img", ariaLabel: "Olivia Rhye" });
    expect(contentOf(root).ariaHidden).toBe(true);
    expect(indicatorOf(root)?.ariaHidden).toBe(true);
  });

  it("is a button with an on_tap, labeled or not, and is not pressable (no pressed visual)", () => {
    const events = [{ event_id: "open", event_type: "on_tap" }];
    const root = render("avatar", { semantic_label: "Olivia Rhye", events });
    expect(root).toMatchObject({ role: "button", ariaLabel: "Olivia Rhye" });
    expect(root.pressable).toBeUndefined();
    expect(render("avatar", { events })).toMatchObject({ role: "button" });
    expect(render("avatar", { events })).not.toHaveProperty("ariaLabel");
  });

  it("has no role and no label without a semantic_label or an on_tap, and a declared event of another type does not make it a button", () => {
    const root = render("avatar", { initials: "OR", events: [{ event_id: "x", event_type: "on_change" }] });
    expect(root.role).toBeUndefined();
    expect(root.ariaLabel).toBeUndefined();
    expect(contentOf(root).ariaHidden).toBe(true);
  });
});

describe("avatar: layout (S10)", () => {
  const sized = (context: RenderContext, data: Record<string, unknown> = {}) => {
    const part = renderBlock({ type: "avatar", data }, context, defaultRegistry);
    if (part === null) throw new Error("avatar rendered nothing");
    return part;
  };

  it("is a square of its side that never grows: not greedy, not a flex child", () => {
    expect(defaultRegistry.layout.fillOf({ type: "avatar", data: {} }, "v", true)).toEqual({ w: false, h: false });
    expect(render("avatar").style.flex).toBe("0 0 auto");
    expect(sized({ axis: "h", hugW: true, hugH: true }, { control_size: "sm" }).style).toEqual({ flex: "0 0 auto", width: 32, height: 32, position: "relative", boxSizing: "border-box", containerType: "size" });
  });

  it("is forced to the parent's content box by a tight parent", () => {
    expect(sized({ axis: "v", tightW: true, tightH: true }).style).toMatchObject({ flex: "1 1 0px", width: "100%", minHeight: 0 });
    expect(sized({ axis: "h", tightW: true, tightH: true }).style).toMatchObject({ flex: "1 1 0px", alignSelf: "stretch", minWidth: 0 });
  });

  it("tells a row or column its main length from its data, and no other layout answer", () => {
    const { layout } = defaultRegistry;
    expect(layout.fixedMain({ type: "avatar", data: { control_size: "sm" } }, "h")).toBe(32);
    expect(layout.fixedMain({ type: "avatar", data: { control_size: "sm", size: { height: 50 } } }, "v")).toBe(50);
    expect(layout.fixedMain({ type: "avatar", data: { control_size: "bogus" } }, "h")).toBe(40);
  });
});

/** The wrappers of a group's drawn avatars, then its "+N" avatar. */
const wrappersOf = (root: BoxPart): BoxPart[] => root.children as BoxPart[];
const slotOf = (wrapper: BoxPart): SlotPart => wrapper.children[0] as SlotPart;
const avatars = (...initials: string[]) => initials.map((text) => ({ type: "avatar", data: { initials: text } }));
const group = (data: Record<string, unknown>): BoxPart => render("avatar_group", data);
const WHITE = "rgb(255, 255, 255)";

/** The slot indexes a group draws over raw `children`, and the text of its "+N" avatar. */
function drawnWith(data: Record<string, unknown>, children: unknown[]) {
  const wrappers = wrappersOf(group({ ...data, children }));
  const slots = wrappers.filter((wrapper) => wrapper.children[0]?.kind === "slot").map((wrapper) => slotOf(wrapper).index);
  const plus = wrappers.find((wrapper) => wrapper.children[0]?.kind === "box")?.children[0] as BoxPart | undefined;
  return { slots, label: plus === undefined ? undefined : (fallbackOf(plus) as TextPart).runs[0]?.text };
}

describe("avatar_group: which avatars are drawn (S9, MUI AvatarGroup)", () => {
  /** The same, for `count` plain avatars. */
  const drawn = (data: Record<string, unknown>, count: number) => drawnWith(data, avatars(...Array.from({ length: count }, (_, index) => String(index))));

  it("draws every child without max_avatars and total_count", () => {
    expect(drawn({}, 3)).toEqual({ slots: [0, 1, 2], label: undefined });
  });

  it("keeps max_avatars - 1 children and a +N avatar when there are more than max_avatars", () => {
    expect(drawn({ max_avatars: 3 }, 5)).toEqual({ slots: [0, 1], label: "+3" });
    expect(drawn({ max_avatars: 2 }, 2)).toEqual({ slots: [0, 1], label: undefined });
    expect(drawn({ max_avatars: 4 }, 3)).toEqual({ slots: [0, 1, 2], label: undefined });
  });

  it("counts the avatars the server did not send with total_count", () => {
    expect(drawn({ total_count: 10 }, 2)).toEqual({ slots: [0, 1], label: "+8" });
    expect(drawn({ total_count: 2 }, 5)).toEqual({ slots: [0, 1, 2, 3, 4], label: undefined });
    expect(drawn({ total_count: 0 }, 0)).toEqual({ slots: [], label: undefined });
    expect(drawn({ max_avatars: 5, total_count: 10 }, 2)).toEqual({ slots: [0, 1], label: "+8" });
    expect(drawn({ max_avatars: 3, total_count: 3 }, 5)).toEqual({ slots: [0, 1, 2], label: undefined });
    expect(drawn({ max_avatars: 3, total_count: 9 }, 5)).toEqual({ slots: [0, 1], label: "+7" });
  });

  it("takes a max_avatars below 2, a total_count below 0 or a fraction as absent (S15)", () => {
    expect(drawn({ max_avatars: 1 }, 4)).toEqual({ slots: [0, 1, 2, 3], label: undefined });
    expect(drawn({ max_avatars: 2.5 }, 4)).toEqual({ slots: [0, 1, 2, 3], label: undefined });
    expect(drawn({ total_count: -1 }, 2)).toEqual({ slots: [0, 1], label: undefined });
    expect(drawn({ total_count: 2.5 }, 2)).toEqual({ slots: [0, 1], label: undefined });
  });
});

describe("avatar_group: layout (S10)", () => {
  const frame = (data: Record<string, unknown>) => {
    const { width, height } = group(data).style;
    return { width, height };
  };

  it("is k × s - (k - 1) × o wide and s tall", () => {
    expect(frame({ children: avatars("A", "B", "C") })).toEqual({ width: 96, height: 40 });
    expect(frame({ control_size: "xs", max_avatars: 3, children: avatars("A", "B", "C", "D", "E") })).toEqual({ width: 64, height: 24 });
    expect(frame({ control_size: "sm", total_count: 10, children: avatars("A", "B") })).toEqual({ width: 80, height: 32 });
    expect(frame({ control_size: "sm", children: avatars("A") })).toEqual({ width: 32, height: 32 });
  });

  it("is 0 × 0 when nothing is drawn, and a group without children is empty (S15)", () => {
    expect(frame({ children: [] })).toEqual({ width: 0, height: 0 });
    expect(frame({ control_size: "sm" })).toEqual({ width: 0, height: 0 });
    expect(frame({ children: "x" })).toEqual({ width: 0, height: 0 });
  });

  it("overlaps each avatar by the size's overlap from the start, later ones painting over earlier ones", () => {
    const wrappers = wrappersOf(group({ control_size: "sm", children: avatars("A", "B", "C") }));
    expect(wrappers.map((wrapper) => wrapper.style.marginInlineStart)).toEqual([undefined, -8, -8]);
    expect(wrappersOf(group({ control_size: "xs", children: avatars("A", "B") }))[1]?.style.marginInlineStart).toBe(-4);
    expect(wrappersOf(group({ children: avatars("A", "B") }))[1]?.style.marginInlineStart).toBe(-12);
    expect(group({ children: avatars("A") }).style).toMatchObject({ display: "flex", alignItems: "center", justifyContent: "flex-start" });
  });

  it("is not greedy, tells a row its length, and takes md for a control_size it does not take (S15)", () => {
    const { layout } = defaultRegistry;
    const block = { type: "avatar_group", data: { control_size: "sm", children: avatars("A", "B") } };
    expect(layout.fillOf(block, "v", true)).toEqual({ w: false, h: false });
    expect(layout.fixedMain(block, "h")).toBe(56);
    expect(layout.fixedMain(block, "v")).toBe(32);
    for (const control_size of ["lg", "2xl", "bogus", 40]) expect(frame({ control_size, children: avatars("A") })).toEqual({ width: 40, height: 40 });
  });

  it("is forced to the parent's content box by a tight parent", () => {
    const part = renderBlock({ type: "avatar_group", data: { children: avatars("A") } }, { axis: "v", tightW: true, tightH: true }, defaultRegistry);
    expect(part?.style).toMatchObject({ flex: "1 1 0px", width: "100%", minHeight: 0 });
  });
});

describe("avatar_group: its avatars (S9)", () => {
  const slotContext = (data: Record<string, unknown>) => slotOf(wrappersOf(group(data))[0] as BoxPart).context;

  it("lays each child out as a fixed avatar with the group's size and ring", () => {
    expect(slotContext({ children: avatars("A") })).toEqual({ axis: "h", hugW: true, hugH: true, avatarGroup: { size: "md", ring: WHITE } });
    expect(slotContext({ control_size: "xs", ring_color: { color: "#0A0A0A" }, children: avatars("A") })).toMatchObject({ avatarGroup: { size: "xs", ring: "rgb(10, 10, 10)" } });
    expect(slotOf(wrappersOf(group({ children: avatars("A", "B") }))[1] as BoxPart)).toMatchObject({ kind: "slot", key: "children", index: 1 });
  });

  it("makes a child take the group's side whatever its own control_size and size say, and honors the rest of it", () => {
    const child = { type: "avatar", data: { control_size: "2xl", size: { width: 90 }, initials: "A", shape: "rect", status: "online" } };
    const part = renderBlock(child, slotContext({ control_size: "sm", children: [child] }), defaultRegistry) as BoxPart;
    expect(part.style).toMatchObject({ width: 32, height: 32 });
    expect(fallbackOf(part)).toMatchObject({ style: { fontSize: 14 } });
    expect(contentOf(part).style.borderRadius).toBe(6);
    expect(indicatorOf(part)?.style).toMatchObject({ width: 8, backgroundColor: "rgb(0, 201, 80)" });
  });

  it("rings every avatar of the group just outside its frame, and the group's ring replaces the border ring, the border inset staying (S16d)", () => {
    const ring = { axis: "h", hugW: true, hugH: true, avatarGroup: { size: "md", ring: WHITE } } as const;
    expect(shapeOf(renderBlock({ type: "avatar", data: {} }, ring, defaultRegistry) as BoxPart).style.boxShadow).toBe(`0 0 0 1.5px ${WHITE}`);
    const bordered = renderBlock({ type: "avatar", data: { show_border: true } }, ring, defaultRegistry) as BoxPart;
    expect(shapeOf(bordered).style.boxShadow).toBe(`0 0 0 1.5px ${WHITE}`);
    expect(contentOf(bordered).style.inset).toBe(1);
    expect(shapeOf(render("avatar", { show_border: true })).style.boxShadow).toBe("0 0 0 1px rgba(0, 0, 0, 0.1)");
    expect(shapeOf(render("avatar")).style.boxShadow).toBeUndefined();
  });

  it("draws the +N avatar as a circle of the group's side filled background_color, with +N in the initials font", () => {
    const wrappers = wrappersOf(group({ control_size: "xs", max_avatars: 3, background_color: { color: "#112233" }, foreground_color: { color: "#445566" }, children: avatars("A", "B", "C", "D") }));
    const plus = wrappers[2]?.children[0] as BoxPart;
    expect(wrappers[2]?.style.marginInlineStart).toBe(-4);
    expect(plus.style).toMatchObject({ width: 24, height: 24 });
    expect(shapeOf(plus).style).toMatchObject({ borderRadius: "50%", boxShadow: `0 0 0 1.5px ${WHITE}` });
    expect(contentOf(plus).style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(fallbackOf(plus)).toMatchObject({ runs: [{ text: "+2" }], style: { fontSize: 12, fontWeight: 600, color: "rgb(68, 85, 102)" } });
    expect(contentOf(plus).ariaHidden).toBeUndefined();
  });

  it("fills the +N avatar with #F5F5F5 and writes it in #737373 by default", () => {
    const plus = wrappersOf(group({ total_count: 5, children: avatars("A") }))[1]?.children[0] as BoxPart;
    expect(contentOf(plus).style.backgroundColor).toBe("rgb(245, 245, 245)");
    expect(fallbackOf(plus)).toMatchObject({ style: { color: "rgb(115, 115, 115)" } });
  });

  it("skips a child that is not an avatar block: not drawn, not counted, no gap (S15)", () => {
    const children = [{ type: "text", data: { text: "x" } }, { type: "avatar", data: { initials: "A" } }, { initials: "AB" }, { type: "avatar" }, "avatar", null, { type: "avatar", data: { initials: "B" } }, { type: "avatar", data: {} }];
    const part = group({ children });
    expect(wrappersOf(part).map((wrapper) => slotOf(wrapper).index)).toEqual([1, 6, 7]);
    expect(part.style).toMatchObject({ width: 96, height: 40 });
    expect(drawnWith({ max_avatars: 2 }, children)).toEqual({ slots: [1], label: "+2" });
  });

  it("is a group named by semantic_label, and has no role without one", () => {
    expect(group({ semantic_label: "Project members", children: avatars("A") })).toMatchObject({ role: "group", ariaLabel: "Project members" });
    expect(group({ children: avatars("A") }).role).toBeUndefined();
  });
});

describe("avatar and avatar_group in a screen", () => {
  it("are both registered, after the blocks that moved before them", () => {
    expect(defaultRegistry.types().slice(-3, -1)).toEqual(["avatar", "avatar_group"]);
    expect(renderBlock({ type: "avatar", data: {} }, ROOT_CONTEXT, defaultRegistry)).not.toBeNull();
  });
});

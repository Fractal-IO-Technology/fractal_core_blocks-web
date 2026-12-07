import type { BlockRenderer } from "../block-renderer.ts";
import { withinParent } from "../layout/parent.ts";
import { box, slot } from "../layout/parts.ts";
import { sizing } from "../layout/sizing.ts";
import type { Data } from "../block-data.ts";
import type { BoxPart, RenderContext, RenderPart } from "../render-tree.ts";
import { str } from "../values.ts";
import { avatarBox } from "./avatar.ts";
import { avatarGroupView } from "./avatar-group-view.ts";
import type { AvatarGroupView } from "./avatar-group-view.ts";
import { avatarView } from "./avatar-view.ts";

/**
 * Contract 2.5 `avatar_group` (odd/tasks/avatar-block.md S9, S10): avatars in a row, each overlapping
 * the one before it from the start, with a `+N` avatar for those not drawn (MUI `AvatarGroup`).
 * The frame is k × side - (k - 1) × overlap wide and side tall (0 × 0 when nothing is drawn), exact
 * when loose, forced by a tight parent, never greedy; the avatars stay at its start, centered
 * vertically, and each later one paints over the one before it. Each child is a slot laid out as a
 * fixed avatar of the group's size, in a ring of the group's `ring_color` (`RenderContext.avatarGroup`);
 * the `+N` avatar is drawn here, as an avatar of its own with no block behind it. A tap on a child with
 * an `on_tap` reaches that child only; any other tap in the frame reaches the group's.
 */
export const avatarGroupRenderer: BlockRenderer = {
  type: "avatar_group",
  layout: {
    fixedMain(data, axis) {
      const { width, height } = avatarGroupView(data).frame;
      return axis === "v" ? height : width;
    },
  },
  render(data, context, fill) {
    const view = avatarGroupView(data);
    const label = str(data.semantic_label);
    const root = box(
      {
        ...withinParent(sizing(fill, context, view.frame), context),
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-start",
      },
      [...view.drawn.map((index, position) => place(slot("children", slotContext(view), index), position, view)), ...more(data, view)],
    );
    return label === undefined ? root : { ...root, role: "group", ariaLabel: label };
  },
};

/** What each avatar of the group is laid out in: fixed, with the group's size and ring. */
function slotContext({ size, ring }: AvatarGroupView): RenderContext {
  return { axis: "h", hugW: true, hugH: true, avatarGroup: { size, ring } };
}

/** `part` as the avatar at `position`: it keeps its size and overlaps the one before it. */
function place(part: RenderPart, position: number, { overlap }: AvatarGroupView): BoxPart {
  return box({ display: "flex", flex: "0 0 auto", ...(position === 0 ? {} : { marginInlineStart: -overlap }) }, [part]);
}

/** The `+N` avatar: a circle in `background_color` writing "+" and N in the initials font, in `foreground_color`. */
function more(data: Data, view: AvatarGroupView): BoxPart[] {
  if (view.extra === 0) return [];
  const avatar = avatarView(
    { initials: `+${view.extra}`, background_color: data.background_color, foreground_color: data.foreground_color },
    { size: view.size, ring: view.ring },
  );
  const frame = sizing({ w: false, h: false }, { axis: "h", hugW: true, hugH: true }, { width: view.side, height: view.side });
  return [place(avatarBox(avatar, frame, true), view.drawn.length, view)];
}

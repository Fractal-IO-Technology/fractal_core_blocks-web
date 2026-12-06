import type { Data } from "../block-data.ts";
import { colorOr } from "./colors.ts";
import { num, obj } from "../values.ts";
import { AVATAR_SIZES, sizeNamed } from "./avatar-view.ts";
import type { AvatarGroupSize } from "./avatar-view.ts";

/**
 * How an `avatar_group` is resolved (contract 2.5, odd/tasks/avatar-block.md S9, S10, S15): its size,
 * which children are drawn, the `+N` avatar for the rest, and the frame they make. Every key of the
 * wrong type or out of range counts as absent; a child that is not an `avatar` block is skipped.
 */

const GROUP_SIZES: readonly AvatarGroupSize[] = ["xs", "sm", "md"];
const DEFAULT_GROUP_SIZE: AvatarGroupSize = "md";

/** How far each avatar overlaps the one before it, by size (Untitled UI `-space-x-1`, `-2`, `-3`). */
export const AVATAR_GROUP_OVERLAPS: Readonly<Record<AvatarGroupSize, number>> = { xs: 4, sm: 8, md: 12 };

export interface AvatarGroupView {
  readonly size: AvatarGroupSize;
  /** Every avatar's side. */
  readonly side: number;
  readonly overlap: number;
  /** The `children` slot indexes drawn, in order. */
  readonly drawn: readonly number[];
  /** How many avatars the `+N` avatar stands for; 0 draws none. */
  readonly extra: number;
  /** The CSS color of the 1.5 point ring around every avatar. */
  readonly ring: string;
  /** The frame: k avatars make k × side - (k - 1) × overlap wide and side tall; 0 × 0 when nothing is drawn. */
  readonly frame: { readonly width: number; readonly height: number };
}

/** An integer of at least `min`, else `undefined`. */
function count(value: unknown, min: number): number | undefined {
  const number = num(value);
  return number !== undefined && Number.isInteger(number) && number >= min ? number : undefined;
}

/** The slot indexes of the children that are `avatar` blocks (a `{ type, data }` with a `type` of `avatar`). */
function avatarSlots(children: unknown): number[] {
  if (!Array.isArray(children)) return [];
  return children.flatMap((child: unknown, index) => {
    const block = obj(child);
    return block?.type === "avatar" && obj(block.data) !== undefined ? [index] : [];
  });
}

/**
 * Which avatars are drawn, as MUI `AvatarGroup` decides (S9). With n avatar children, T = `total_count`
 * (else n) and M = `max_avatars` (else unbounded): c = M when T = M, else M - 1; shown = min(n, c)
 * (the schema's min(n + 1, c) never binds there); extra = max(T - n, T - shown, 0).
 */
export function avatarGroupView(data: Data): AvatarGroupView {
  const size = sizeNamed(data.control_size, GROUP_SIZES, DEFAULT_GROUP_SIZE);
  const slots = avatarSlots(data.children);
  const n = slots.length;
  const total = count(data.total_count, 0) ?? n;
  const max = count(data.max_avatars, 2);
  const room = max === undefined ? Number.POSITIVE_INFINITY : total === max ? max : max - 1;
  const shown = Math.min(n, room);
  const extra = Math.max(total - n, total - shown, 0);
  const side = AVATAR_SIZES[size].side;
  const overlap = AVATAR_GROUP_OVERLAPS[size];
  const k = shown + (extra > 0 ? 1 : 0);
  return {
    size,
    side,
    overlap,
    drawn: slots.slice(0, shown),
    extra,
    ring: colorOr(data.ring_color, { color: "#FFFFFF" }),
    frame: k === 0 ? { width: 0, height: 0 } : { width: k * side - (k - 1) * overlap, height: side },
  };
}

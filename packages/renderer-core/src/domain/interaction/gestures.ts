import type { BlockEvent } from "../events.ts";
import { obj } from "../values.ts";
import type { LooseData } from "../values.ts";
import { posted } from "./declared-events.ts";

/** The gestures any block can declare an event for. */
export type TapGesture = "on_tap" | "on_large_tap" | "on_double_tap";

/**
 * Whether a block takes gestures and edits: `is_enabled`, or `config.is_enabled` for the blocks that
 * keep it there (`text_field`, `pin_input`), is not `false`.
 */
export function isEnabled(data: LooseData): boolean {
  return data.is_enabled !== false && obj(data.config)?.is_enabled !== false;
}

/**
 * What a gesture on a block posts: the first event the block declares for it. A disabled block
 * (see {@link isEnabled}) posts nothing, like the Android and composer renderers, which make it
 * untappable.
 */
export function gestureEvents(data: LooseData, gesture: TapGesture): BlockEvent[] {
  return isEnabled(data) ? posted(data, gesture) : [];
}

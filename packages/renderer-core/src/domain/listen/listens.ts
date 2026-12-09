import type { BlockEvent } from "../events.ts";
import { obj } from "../values.ts";
import type { LooseData } from "../values.ts";

/**
 * What one `listens` entry of a block does when its event fires (`@fractalio/spec` README,
 * "What a listening block does"): `set` changes keys of the block's own data, `request` posts an
 * action message for the block. An entry with neither does nothing.
 */
export interface Listen {
  readonly set?: LooseData;
  readonly request: boolean;
}

/**
 * The entries of a block's `listens` that `event` matches (the same `event_id` and the same
 * `event_type`), in the order the block declares them. Read leniently, as the iOS renderer reads
 * them: an entry that is not an object or has no string `event_id` and `event_type` is skipped, a
 * `set` that is not an object is left out, and only `request: true` asks for a request.
 */
export function listensTo(data: LooseData, event: Pick<BlockEvent, "event_id" | "event_type">): Listen[] {
  if (!Array.isArray(data.listens)) return [];
  return data.listens.flatMap((raw: unknown): Listen[] => {
    const entry = obj(raw);
    if (entry === undefined || typeof entry.event_id !== "string" || typeof entry.event_type !== "string") return [];
    if (entry.event_id !== event.event_id || entry.event_type !== event.event_type) return [];
    const set = obj(entry.set);
    return [set === undefined ? { request: entry.request === true } : { set, request: entry.request === true }];
  });
}

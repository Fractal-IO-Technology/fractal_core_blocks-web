import type { BlockEvent, EventType } from "../events.ts";
import { obj, str } from "../values.ts";
import type { LooseData } from "../values.ts";

/** What an edit or a toggle of an input block does: the value it then holds and the events it posts. */
export interface InputChange<V> {
  readonly value: V;
  readonly events: readonly BlockEvent[];
}

/**
 * The first event of `type` that a block declares in its `events[]` with an `event_id`, or
 * `undefined`. Only the first one is posted, as the iOS (`events?.first(where:)`) and Android
 * (`BlockCommon.event`) renderers do. Entries that are not objects or have no `event_id` are skipped.
 *
 * `event_data` is kept exactly as declared, the same object, since an action carries it unchanged
 * as its `context`; one that is not an object is left out. `local` is kept only as `true`.
 */
export function firstEvent(data: LooseData, type: EventType): BlockEvent | undefined {
  if (!Array.isArray(data.events)) return undefined;
  for (const raw of data.events) {
    const event = obj(raw);
    const id = str(event?.event_id);
    if (event === undefined || id === undefined || event.event_type !== type) continue;
    const eventData = obj(event.event_data);
    return { event_id: id, event_type: type, ...(eventData === undefined ? {} : { event_data: eventData }), ...(event.local === true ? { local: true } : {}) };
  }
  return undefined;
}

/** {@link firstEvent} as a list of none or one, the shape every interaction returns. */
export function posted(data: LooseData, type: EventType): BlockEvent[] {
  const event = firstEvent(data, type);
  return event === undefined ? [] : [event];
}

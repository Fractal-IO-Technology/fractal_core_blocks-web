/**
 * Block events as the contract declares them in a block's `events[]` (`@fractalio/spec` 2.4.0): what
 * the interaction helpers emit when a gesture or an edit fires one, and what the application layer
 * turns into an action message.
 */

/** The gestures and edits an event can be declared for. */
export type EventType = "on_tap" | "on_large_tap" | "on_double_tap" | "on_change" | "on_complete";

/**
 * One declared event: its `event_id`, its type, the `event_data` the action carries as `context`,
 * unchanged, and `local: true` when it stays on the device: no action message is posted for it,
 * and only the blocks that listen to it and the application receive it.
 */
export interface BlockEvent {
  readonly event_id: string;
  readonly event_type: EventType;
  readonly event_data?: Readonly<Record<string, unknown>>;
  readonly local?: true;
}

/**
 * An event that fired, with the `id` of the block that fired it when the block has one, and the
 * `id` of the listening block that asks for its action (`request`) when that block has one.
 */
export interface FiredEvent {
  readonly event: BlockEvent;
  readonly sourceBlockId?: string;
  readonly targetBlockId?: string;
}

/**
 * An event the application posts into the screens it shows (`@fractalio/spec` README, "Who
 * receives an event"): no block declares it, so no action message is posted for it; the blocks
 * that listen to it handle it, reading `data` as the event's data.
 */
export interface ApplicationEvent {
  readonly event_id: string;
  readonly event_type: EventType;
  readonly data?: Readonly<Record<string, unknown>>;
}

/** An event the application posts, as it fires on a screen: from no block, `data` as its `event_data`. */
export function applicationFired({ event_id, event_type, data }: ApplicationEvent): FiredEvent {
  return { event: { event_id, event_type, ...(data === undefined ? {} : { event_data: data }) } };
}

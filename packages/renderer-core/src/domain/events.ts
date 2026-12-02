/**
 * Block events as the contract declares them in a block's `events[]` (`@fractalio/spec` 2.3.2): what
 * the interaction helpers emit when a gesture or an edit fires one, and what the application layer
 * turns into an action message.
 */

/** The gestures and edits an event can be declared for. */
export type EventType = "on_tap" | "on_large_tap" | "on_double_tap" | "on_change" | "on_complete";

/** One declared event: its `event_id`, its type, and the `event_data` the action carries as `context`, unchanged. */
export interface BlockEvent {
  readonly event_id: string;
  readonly event_type: EventType;
  readonly event_data?: Readonly<Record<string, unknown>>;
}

/** An event that fired, with the `id` of the block that fired it when the block has one. */
export interface FiredEvent {
  readonly event: BlockEvent;
  readonly sourceBlockId?: string;
}

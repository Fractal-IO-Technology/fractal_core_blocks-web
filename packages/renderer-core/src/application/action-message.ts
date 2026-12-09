import type { ActionMessage } from "@fractalio/spec";
import type { FiredEvent } from "../domain/events.ts";
import type { InputSnapshot } from "./input-values.ts";

/** The protocol version of the action messages this renderer posts. */
export const ACTION_PROTOCOL_VERSION = "1.0";

/** Everything an action message says, read when its event fired. */
export interface ActionMessageInput {
  /** The event that fired. */
  readonly fired: FiredEvent;
  /** The `screen_id` of the screen document shown when it fired; `undefined` when it has none. */
  readonly screenId: string | undefined;
  /** The input values read when it fired; `undefined` when the screen has no input with an `id`. */
  readonly values: InputSnapshot | undefined;
  /** The renderer's clock when it fired. */
  readonly firedAt: Date;
}

/**
 * Builds the action message for a fired event (`@fractalio/spec` README, "Building the action
 * message"; it always passes `actionMessageSchema` for an event the contract allows).
 *
 * `name` and `event_type` are the event's `event_id` and `event_type`, and `context` its
 * `event_data`, unchanged: never merged with the input values, which travel in `values`.
 * `target_block_id` is the listening block that asked for the action (README, "`request`"). Optional
 * members are left out when absent, never sent empty or `null`.
 */
export function buildActionMessage({ fired, screenId, values, firedAt }: ActionMessageInput): ActionMessage {
  const { event } = fired;
  return {
    fractal: ACTION_PROTOCOL_VERSION,
    action: {
      name: event.event_id,
      ...(screenId === undefined ? {} : { screen_id: screenId }),
      ...(fired.sourceBlockId === undefined ? {} : { source_block_id: fired.sourceBlockId }),
      ...(fired.targetBlockId === undefined ? {} : { target_block_id: fired.targetBlockId }),
      event_type: event.event_type,
      timestamp: utcTimestamp(firedAt),
      // The contract types `event_data` values as JSON values; the screen schema already checked them.
      ...(event.event_data === undefined ? {} : { context: event.event_data as ActionMessage["action"]["context"] }),
      ...(values === undefined ? {} : { values: { ...values } }),
    },
  };
}

/**
 * `date` in ISO 8601 UTC ending in `Z`, to the millisecond, with the fraction only when there is
 * one: `2026-11-17T03:45:00Z`, `2026-11-17T03:45:00.123Z`.
 */
function utcTimestamp(date: Date): string {
  return date.toISOString().replace(/\.000Z$/, "Z");
}

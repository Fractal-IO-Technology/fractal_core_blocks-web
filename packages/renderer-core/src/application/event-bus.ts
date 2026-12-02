import { applicationFired } from "../domain/events.ts";
import type { ApplicationEvent, BlockEvent, FiredEvent } from "../domain/events.ts";
import type { ActionScreenState } from "./action-screen-state.ts";

/** A screen on display, as the bus reaches it: its `screen_id` now, and how an application event gets in. */
export interface EventBusScreen {
  readonly screenId: string | undefined;
  post(event: ApplicationEvent): void;
}

/**
 * An event as the application observes it: one a block of a screen on display fired (`local` ones
 * included), or one the application posted.
 */
export interface BusEvent {
  readonly origin: "block" | "application";
  /** `event_id`, `event_type`, and its data as `event_data` (declared by the block, or posted with it). */
  readonly event: BlockEvent;
  /** The `screen_id` of the screen it fired on, or the one it was posted to; absent when none (posted to every screen). */
  readonly screenId?: string;
  /** The `id` of the block that fired it, when it has one; never for an event the application posted. */
  readonly sourceBlockId?: string;
}

/** A screen's link to the bus. */
export interface EventBusAttachment {
  /** Tells the bus's observers that a block of the screen fired `fired`. */
  publish(fired: FiredEvent): void;
  /** Takes the screen off the bus: nothing is posted to it any more. */
  detach(): void;
}

/**
 * The application's side of a screen's events (`@fractalio/spec` README, "Who receives an event";
 * the Observer pattern, as the iOS renderer's `FIOCoreEventBlockManagement`): it posts events into
 * the screens on display, to one by its `screen_id` or to all of them, and observes the events those
 * screens fire. A view model can observe an event, apply its own logic and post another one for a
 * block to listen to.
 *
 * Screens attach while they are on display (`connectEventBus`). An event the application posts
 * reaches the screens first, then the observers, once. Posting never posts an action of its own.
 */
export class EventBus {
  private readonly screens = new Set<EventBusScreen>();
  private readonly observers = new Set<(event: BusEvent) => void>();

  /**
   * Posts `event` into every screen on display, or only into those whose `screen_id` is
   * `to.screenId`; the blocks that listen to it handle it. Then tells the observers.
   */
  post(event: ApplicationEvent, to?: { readonly screenId: string }): void {
    for (const screen of [...this.screens]) if (to === undefined || screen.screenId === to.screenId) screen.post(event);
    this.notify({ origin: "application", event: applicationFired(event).event, ...(to === undefined ? {} : { screenId: to.screenId }) });
  }

  /** Calls `observer` with every event of the screens on display and every event posted, until the returned function is called. */
  observe(observer: (event: BusEvent) => void): () => void {
    this.observers.add(observer);
    return () => {
      this.observers.delete(observer);
    };
  }

  /** Puts `screen` on the bus until the attachment is detached. */
  attach(screen: EventBusScreen): EventBusAttachment {
    this.screens.add(screen);
    return {
      publish: (fired) => {
        const { screenId } = screen;
        this.notify({
          origin: "block",
          event: fired.event,
          ...(screenId === undefined ? {} : { screenId }),
          ...(fired.sourceBlockId === undefined ? {} : { sourceBlockId: fired.sourceBlockId }),
        });
      },
      detach: () => {
        this.screens.delete(screen);
      },
    };
  }

  private notify(event: BusEvent): void {
    for (const observer of [...this.observers]) observer(event);
  }
}

/**
 * The bus screens use unless the application gives another (as `FIOCoreEventBlockManagement.shared`
 * on iOS): every screen on display is on it, so the application reaches all of them from one place.
 */
export const defaultEventBus: EventBus = new EventBus();

/**
 * Puts `state` on `bus` until the returned function is called: the application's events reach its
 * listening blocks (by its `screen_id` at the time of posting), and the events its blocks fire reach
 * the bus's observers.
 */
export function connectEventBus(state: ActionScreenState, bus: EventBus): () => void {
  const attachment = bus.attach(state);
  const stop = state.onFire((fired) => attachment.publish(fired));
  return () => {
    stop();
    attachment.detach();
  };
}

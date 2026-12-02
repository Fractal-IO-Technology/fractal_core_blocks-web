import type { FiredEvent } from "../domain/events.ts";
import type { ActionFailure } from "./action-failure.ts";
import type { ActionScreenState } from "./action-screen-state.ts";
import { ActionSession } from "./action-session.ts";
import type { ActionSender, Clock } from "./ports.ts";
import type { ResponseCommandRegistry } from "./response-commands.ts";

/** Where a screen's actions go and what the application does with their answers. */
export interface ActionScreenSessionOptions {
  /** The backend's actions URL: application configuration, never read from a screen or a response. */
  readonly url: string;
  /** Extra headers (authentication, for example), asked for again on every request. */
  readonly headers?: () => Readonly<Record<string, string>>;
  readonly sender: ActionSender;
  readonly clock: Clock;
  /** The handlers of the response message kinds; the contract's three by default. */
  readonly commands?: ResponseCommandRegistry;
  /** A `navigate` message: the application opens the screen `screenId`. */
  readonly onNavigate: (screenId: string) => void;
  /** An `error` message. The screen stays as it is. */
  readonly onError: (code: string, message: string) => void;
  /** An action got no response to apply; nothing was applied. */
  readonly onFailure: (failure: ActionFailure) => void;
  /** Sees every event the screen fires, before its action is queued. */
  readonly onEvent?: (fired: FiredEvent) => void;
}

/** A live link between a screen and its ActionSession. */
export interface ActionScreenConnection {
  /** Resolves once no action is queued or in flight (see `ActionSession.idle`). */
  idle(): Promise<void>;
  /** Stops posting the screen's events and drops the actions not sent yet. Final. */
  disconnect(): void;
}

/**
 * Posts the actions of every event `state` fires through a new ActionSession and applies the
 * answers to it: a `screen` message replaces the document `state` shows (later actions carry its
 * `screen_id`), `navigate` and `error` go to the application. The session reads `state`'s input
 * values and `screen_id` when each event fires. Disconnect when the screen goes away.
 */
export function connectActionSession(state: ActionScreenState, options: ActionScreenSessionOptions): ActionScreenConnection {
  const { url, headers, sender, clock, commands, onNavigate, onError, onFailure, onEvent } = options;
  const session = new ActionSession({
    url,
    ...(headers === undefined ? {} : { headers }),
    sender,
    clock,
    ...(commands === undefined ? {} : { commands }),
    values: state.values,
    screenId: () => state.screenId,
    target: { showScreen: (document) => state.replace(document), navigate: onNavigate, error: onError },
    onFailure,
  });
  const stop = state.onFire((fired) => {
    onEvent?.(fired);
    session.fire(fired);
  });
  return {
    idle: () => session.idle(),
    disconnect: () => {
      stop();
      session.dispose();
    },
  };
}

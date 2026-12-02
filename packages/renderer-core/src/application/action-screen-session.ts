import type { FiredEvent } from "../domain/events.ts";
import type { ActionFailure } from "./action-failure.ts";
import type { BlockFailure } from "./block-failure.ts";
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
  /** The handlers of the response message kinds; the contract's four by default. */
  readonly commands?: ResponseCommandRegistry;
  /** A `navigate` message: the application opens the screen `screenId`. */
  readonly onNavigate: (screenId: string) => void;
  /** An `error` message. The screen stays as it is. */
  readonly onError: (code: string, message: string) => void;
  /** An action got no response to apply; nothing was applied. */
  readonly onFailure: (failure: ActionFailure) => void;
  /**
   * A block was not changed as asked: a listener's `set` failed, or a `replace` message names a
   * block that is not on the screen. That block stays as it was. Ignored when absent.
   */
  readonly onBlockFailure?: (failure: BlockFailure) => void;
  /** Sees every event the screen's blocks fire (`local` ones included), before its actions are queued. */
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
 * Posts every action `state` posts (an event's own, unless it is `local`, then one per listening
 * block that asks) through a new ActionSession, one at a time in that order, with the input values
 * read when its event fired, and applies the answers to `state`: a `screen` message replaces the
 * document it shows (later actions carry its `screen_id`), `replace` swaps one of its blocks,
 * `navigate` and `error` go to the application. Disconnect when the screen goes away.
 */
export function connectActionSession(state: ActionScreenState, options: ActionScreenSessionOptions): ActionScreenConnection {
  const { url, headers, sender, clock, commands, onNavigate, onError, onFailure, onBlockFailure, onEvent } = options;
  const session = new ActionSession({
    url,
    ...(headers === undefined ? {} : { headers }),
    sender,
    clock,
    ...(commands === undefined ? {} : { commands }),
    values: state.values,
    screenId: () => state.screenId,
    target: {
      showScreen: (document) => state.replace(document),
      replaceBlock: (blockId, block) => state.replaceBlock(blockId, block),
      navigate: onNavigate,
      error: onError,
    },
    onFailure,
  });
  const stops = [
    state.onFire((fired) => onEvent?.(fired)),
    state.onAction(({ fired, values }) => session.fire(fired, { values })),
    state.onBlockFailure((failure) => onBlockFailure?.(failure)),
  ];
  return {
    idle: () => session.idle(),
    disconnect: () => {
      for (const stop of stops) stop();
      session.dispose();
    },
  };
}

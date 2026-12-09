"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { ActionScreenState, connectActionSession, connectEventBus, defaultEventBus, defaultRegistry, FetchActionSender, ROOT_CONTEXT, systemClock } from "@fractalio/renderer-core";
import type { ActionFailure, ActionSender, BlockFailure, BlockRegistry, Clock, EventBus, FiredEvent, ScreenDocument } from "@fractalio/renderer-core";
import type { IconProvider } from "../icon-provider.ts";
import { LucideIcons } from "../icons/lucide.tsx";
import { defaultBlockFrame } from "../screen/block-frame.tsx";
import type { RenderBlockFrame } from "../screen/block-frame.tsx";
import { BlockView } from "../screen/block-view.tsx";
import { actionInteraction } from "./action-interaction.tsx";
import { GestureRecognizer } from "./gesture-recognizer.ts";

/**
 * How a screen's actions reach the backend (Android `ActionConfig`). All of it is the application's
 * configuration: nothing here is ever read from a screen document or a response, so a screen cannot
 * choose where the user's values are sent.
 */
export interface ActionConfig {
  /** The backend's actions URL. */
  readonly url: string;
  /** Extra headers (authentication, for example), called for every request, so a refreshed token is used by the next action. */
  readonly headers?: () => Readonly<Record<string, string>>;
  /** How a message is sent; default a `FetchActionSender` (POST, no redirects followed, 30 s timeout). */
  readonly sender?: ActionSender;
  /** Stamps each action with the time its event fired; default `systemClock`. */
  readonly clock?: Clock;
}

export interface FractalActionScreenProps {
  /**
   * The screen to show (`{ fractal, screen_id?, data }`). Passing another document (one that is not
   * equal to the last one passed, as JSON) shows that one instead, with no block state.
   */
  readonly document: ScreenDocument;
  /** Where and how the action messages are sent. A new `url`, `sender` or `clock` starts a new queue. */
  readonly actions: ActionConfig;
  /** A `navigate` message: the application opens the screen `screenId`. */
  readonly onNavigate: (screenId: string) => void;
  /** An `error` message: `code` and `message` for the application. The screen stays. */
  readonly onError: (code: string, message: string) => void;
  /** An action got no valid answer (no response, another status, an invalid body). Nothing was applied. */
  readonly onFailure: (failure: ActionFailure) => void;
  /**
   * A block was not changed as asked: a listening block's `set` failed (`SET_PATH_NOT_FOUND`,
   * `SET_NOT_TEXT`, `SET_FORMAT_INVALID`, `SET_TYPE_MISMATCH`), or a `replace` message names a block
   * that is not on the screen. That block stays as it was. Ignored when absent.
   */
  readonly onBlockFailure?: (failure: BlockFailure) => void;
  /** Sees every event the screen's blocks fire (`local` ones included), before its actions are queued. */
  readonly onEvent?: (fired: FiredEvent) => void;
  /**
   * The bus the screen is on while it is mounted: the application posts events into it (to this
   * screen by its `screen_id`, or to every screen) and observes the events its blocks fire. Default
   * `defaultEventBus`, shared by every screen that is given none.
   */
  readonly events?: EventBus;
  /** The renderers to draw blocks with; default `defaultRegistry`. */
  readonly registry?: BlockRegistry;
  /** The width of the screen in points, as `FractalScreen` takes it: a `responsive` block chooses its child by it. */
  readonly width?: number;
  /** Draws the glyphs (`icon` parts); default `LucideIcons`. */
  readonly icons?: IconProvider;
  /** Draws each block's frame; it receives the gesture handlers in `info.props`, so spread them. */
  readonly renderBlockFrame?: RenderBlockFrame;
}

/**
 * A Fractal screen that speaks the protocol's actions (Android `FIOCoreActionScreen`; the "Actions"
 * section of the `@fractalio/spec` README): its blocks take taps, double taps, long presses and
 * typing, each event a block declares posts an action message to `actions.url` with the screen's
 * input values, and the answers are applied in order: a `screen` replaces what is shown, `replace`
 * swaps one block, `navigate` and `error` go to the application, a failure to `onFailure`. One
 * action is sent at a time; unmounting drops the ones not sent yet.
 *
 * Listening ("Listening" in the same README): a block that declares `listens` handles the events
 * the screen's blocks fire and the ones the application posts on `events`, changing itself (`set`)
 * or asking the backend (`request`); an event declared `local` posts no action of its own.
 *
 * Block state (a check box ticked, the text typed) is data patched over the document in the core's
 * `ActionScreenState`, drawn by the same presentational screen as `FractalScreen`; a new document,
 * from the application or a response, starts from its own initial values.
 */
export function FractalActionScreen(props: FractalActionScreenProps): ReactNode {
  const { document, width, icons = LucideIcons, renderBlockFrame = defaultBlockFrame } = props;
  const registry = width === undefined ? (props.registry ?? defaultRegistry) : (props.registry ?? defaultRegistry).forWidth(width);
  const state = useActionScreenState(document);
  const [gestures] = useState(() => new GestureRecognizer());
  useActionSession(state, props);
  useEventBus(state, props.events ?? defaultEventBus);
  // A gesture waiting on a screen that is gone is dropped.
  useEffect(() => () => gestures.cancel(), [gestures, state.revision]);

  const interaction = actionInteraction(state, gestures, renderBlockFrame);
  return <BlockView key={state.revision} block={state.block} path={[]} context={ROOT_CONTEXT} settings={{ registry, appearance: "render", icons, renderBlockFrame, interaction }} />;
}

/** The screen's state, kept for the component's life, showing `document`, redrawn on every change. */
function useActionScreenState(document: ScreenDocument): ActionScreenState {
  const [state] = useState(() => new ActionScreenState(document));
  // Idempotent, so it runs while drawing (Android's `state.show(document)` in composition).
  state.show(document);
  useSyncExternalStore(
    state.subscribe,
    () => state.version,
    () => state.version,
  );
  return state;
}

/**
 * Connects the screen to an ActionSession while it is mounted: created in an effect and disposed in
 * its cleanup, so StrictMode's second mount gets a fresh session. The callbacks and headers are read
 * at the time they are needed, so new ones never restart the queue.
 */
function useActionSession(state: ActionScreenState, props: FractalActionScreenProps): void {
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const { url, sender, clock } = props.actions;
  useEffect(() => {
    const connection = connectActionSession(state, {
      url,
      headers: () => latest.current.actions.headers?.() ?? {},
      sender: sender ?? new FetchActionSender(),
      clock: clock ?? systemClock,
      onNavigate: (screenId) => latest.current.onNavigate(screenId),
      onError: (code, message) => latest.current.onError(code, message),
      onFailure: (failure) => latest.current.onFailure(failure),
      onBlockFailure: (failure) => latest.current.onBlockFailure?.(failure),
      onEvent: (fired) => latest.current.onEvent?.(fired),
    });
    return () => connection.disconnect();
  }, [state, url, sender, clock]);
}

/** Puts the screen on `bus` while it is mounted; another bus moves it there. */
function useEventBus(state: ActionScreenState, bus: EventBus): void {
  useEffect(() => connectEventBus(state, bus), [state, bus]);
}

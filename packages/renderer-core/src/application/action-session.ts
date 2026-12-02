import type { ActionMessage } from "@fractalio/spec";
import type { FiredEvent } from "../domain/events.ts";
import type { ActionFailure } from "./action-failure.ts";
import { buildActionMessage } from "./action-message.ts";
import type { InputSnapshot, InputValues } from "./input-values.ts";
import type { ActionReply, ActionSender, Clock } from "./ports.ts";
import { parseResponse } from "./response.ts";
import type { ResponseCommand, ResponseCommandRegistry, ResponseTarget } from "./response-commands.ts";
import { defaultResponseCommands, planResponse } from "./response-commands.ts";

/** What an ActionSession needs: where actions go, how, and what their answers act on. */
export interface ActionSessionOptions {
  /** The backend's actions URL: application configuration, never read from a screen or a response. */
  readonly url: string;
  /** Extra headers (authentication, for example), asked for again on every request. */
  readonly headers?: () => Readonly<Record<string, string>>;
  /** Transports each request. */
  readonly sender: ActionSender;
  /** Stamps each action with the time its event fired. */
  readonly clock: Clock;
  /** The inputs of the screen shown, read when an event fires. */
  readonly values: InputValues;
  /** The `screen_id` of the screen document shown now, `undefined` when it has none. */
  readonly screenId: () => string | undefined;
  /** What the messages of a response act on. */
  readonly target: ResponseTarget;
  /** Told about every action that got no response to apply. Nothing of it was applied. */
  readonly onFailure: (failure: ActionFailure) => void;
  /** The handlers of the response message kinds; the contract's four by default. */
  readonly commands?: ResponseCommandRegistry;
}

const CONTENT_TYPE = "content-type";
const JSON_HEADERS = { "Content-Type": "application/json" } as const;

/**
 * Posts the action of every fired event and applies the answers (`@fractalio/spec` README,
 * "Actions"): PostAction and ApplyResponse as one use case, because the protocol orders them.
 *
 * `fire` reads all the message says (input values, `screen_id`, time) at once, then queues it. A
 * single consumer sends one action at a time, in firing order, and applies every message of its
 * answer before it sends the next. Only a `200` with a valid response is applied, whole; anything
 * else is an ActionFailure reported to `onFailure`, nothing is applied and the next action is sent
 * as usual. The application's `target` and `onFailure` must not throw: an error they throw stops
 * the consumer, and the actions still queued are sent after the next `fire`.
 */
export class ActionSession {
  private readonly options: ActionSessionOptions;
  private readonly commands: ResponseCommandRegistry;
  private readonly pending: ActionMessage[] = [];
  private readonly idleWaiters: Array<() => void> = [];
  private running = false;
  private disposed = false;

  constructor(options: ActionSessionOptions) {
    this.options = options;
    this.commands = options.commands ?? defaultResponseCommands;
  }

  /**
   * Queues the action of `fired`, with the `screen_id` and time of now and the input values read
   * now, or `read.values` when given: the values read when the event fired, for an action posted
   * after listeners changed the screen (README, "`request`"). Ignored once disposed.
   */
  fire(fired: FiredEvent, read?: { readonly values: InputSnapshot | undefined }): void {
    if (this.disposed) return;
    const { values, screenId, clock } = this.options;
    const snapshot = read === undefined ? values.snapshot() : read.values;
    this.pending.push(buildActionMessage({ fired, screenId: screenId(), values: snapshot, firedAt: clock.now() }));
    if (!this.running) {
      this.running = true;
      void this.drain();
    }
  }

  /**
   * Resolves once no action is queued or in flight (at once when none is, and at once on
   * `dispose`). For tests and for hosts that need to wait for the queue to settle.
   */
  idle(): Promise<void> {
    if (!this.running || this.disposed) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  /** Drops the actions not sent yet and ignores the answer of the one in flight. Final. */
  dispose(): void {
    this.disposed = true;
    this.pending.length = 0;
    this.settle();
  }

  private async drain(): Promise<void> {
    try {
      for (let next = this.pending.shift(); next !== undefined && !this.disposed; next = this.pending.shift()) {
        await this.exchange(next);
      }
    } finally {
      this.running = false;
      this.settle();
    }
  }

  /** Sends one action, waits for its answer and applies it or reports why not. */
  private async exchange(message: ActionMessage): Promise<void> {
    const outcome = await this.send(message);
    if (this.disposed) return;
    if ("failure" in outcome) this.options.onFailure(outcome.failure);
    else for (const command of outcome.commands) command.execute(this.options.target);
  }

  /** The commands an answer brings, or the failure it is; judged by status and body alone. */
  private async send(message: ActionMessage): Promise<{ readonly commands: readonly ResponseCommand[] } | { readonly failure: ActionFailure }> {
    let reply: ActionReply;
    try {
      const { url, headers, sender } = this.options;
      reply = await sender.send({ url, headers: jsonHeaders(headers?.() ?? {}), body: JSON.stringify(message) });
    } catch (cause) {
      return { failure: { kind: "no_response", cause } };
    }
    if (reply.status !== 200) return { failure: { kind: "unexpected_status", status: reply.status } };
    const response = parseResponse(reply.body);
    if (!response.ok) return { failure: { kind: "invalid_response", reason: response.reason } };
    const plan = planResponse(response.messages, this.commands);
    return plan.ok ? { commands: plan.commands } : { failure: { kind: "invalid_response", reason: plan.reason } };
  }

  private settle(): void {
    for (const resolve of this.idleWaiters.splice(0)) resolve();
  }
}

/** The application's headers with the content type the protocol fixes, which they cannot replace. */
function jsonHeaders(headers: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
  const kept = Object.entries(headers).filter(([name]) => name.toLowerCase() !== CONTENT_TYPE);
  return { ...Object.fromEntries(kept), ...JSON_HEADERS };
}

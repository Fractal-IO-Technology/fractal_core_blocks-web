import type { Screen } from "@fractalio/spec";
import type { ActionReply, ActionRequest, ActionSender, Clock } from "../../src/application/ports.ts";
import type { ResponseTarget } from "../../src/application/index.ts";
import type { BlockEvent, FiredEvent } from "../../src/domain/events.ts";

/** One request the fake sender got, with the means to answer it. */
export interface PendingRequest {
  readonly request: ActionRequest;
  readonly message: unknown;
  answer(reply: ActionReply): void;
  fail(cause: unknown): void;
}

/**
 * An ActionSender that holds every request until the test answers it, so a test sees exactly what
 * was sent and when.
 */
export class FakeSender implements ActionSender {
  readonly requests: PendingRequest[] = [];
  private readonly waiters: Array<() => void> = [];

  send(request: ActionRequest): Promise<ActionReply> {
    return new Promise((resolve, reject) => {
      this.requests.push({ request, message: JSON.parse(request.body), answer: resolve, fail: reject });
      for (const wake of this.waiters.splice(0)) wake();
    });
  }

  /** The request at [index], once it was sent. */
  async nth(index: number): Promise<PendingRequest> {
    while (this.requests.length <= index) await new Promise<void>((resolve) => this.waiters.push(resolve));
    const pending = this.requests[index];
    if (pending === undefined) throw new Error(`no request ${index}`);
    return pending;
  }
}

/** An ActionSender that answers every request at once with [reply]. */
export function answering(reply: (request: ActionRequest) => ActionReply): ActionSender & { readonly requests: ActionRequest[] } {
  const requests: ActionRequest[] = [];
  return {
    requests,
    send: (request) => {
      requests.push(request);
      return Promise.resolve(reply(request));
    },
  };
}

/** A clock the test sets. */
export class FakeClock implements Clock {
  current: Date;
  constructor(iso = "2026-11-17T03:45:00Z") {
    this.current = new Date(iso);
  }
  now(): Date {
    return new Date(this.current.getTime());
  }
}

export type Applied =
  | { readonly kind: "screen"; readonly document: Screen }
  | { readonly kind: "replace"; readonly blockId: string; readonly block: unknown }
  | { readonly kind: "navigate"; readonly screenId: string }
  | { readonly kind: "error"; readonly code: string; readonly message: string };

/** A ResponseTarget that records what it was asked to do, in order. */
export class RecordingTarget implements ResponseTarget {
  readonly applied: Applied[] = [];
  showScreen(document: Screen): void {
    this.applied.push({ kind: "screen", document });
  }
  replaceBlock(blockId: string, block: unknown): void {
    this.applied.push({ kind: "replace", blockId, block });
  }
  navigate(screenId: string): void {
    this.applied.push({ kind: "navigate", screenId });
  }
  error(code: string, message: string): void {
    this.applied.push({ kind: "error", code, message });
  }
}

/** A fired `on_tap` event named [name], from the block [sourceBlockId] when given. */
export function tap(name: string, sourceBlockId?: string, eventData?: BlockEvent["event_data"]): FiredEvent {
  const event: BlockEvent = eventData === undefined ? { event_id: name, event_type: "on_tap" } : { event_id: name, event_type: "on_tap", event_data: eventData };
  return sourceBlockId === undefined ? { event } : { event, sourceBlockId };
}

/** A `200` whose body is [response] as JSON. */
export function ok(response: unknown): ActionReply {
  return { status: 200, body: JSON.stringify(response) };
}

/** A valid response that navigates to [screenId]. */
export function navigateTo(screenId: string): ActionReply {
  return ok({ fractal: "1.0", messages: [{ navigate: { screen_id: screenId } }] });
}

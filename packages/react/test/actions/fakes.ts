import type { ActionReply, ActionRequest, ActionSender, Clock } from "@fractalio/renderer-core";

/** One request the fake sender got, with its parsed action and the means to answer it. */
export interface SentAction {
  readonly request: ActionRequest;
  readonly action: Readonly<Record<string, unknown>>;
  answer(reply: ActionReply): void;
  fail(cause: unknown): void;
}

/** An ActionSender that holds every request until the test answers it. */
export class FakeSender implements ActionSender {
  readonly sent: SentAction[] = [];

  send(request: ActionRequest): Promise<ActionReply> {
    return new Promise((resolve, reject) => {
      const { action } = JSON.parse(request.body) as { action: Record<string, unknown> };
      this.sent.push({ request, action, answer: resolve, fail: reject });
    });
  }

  /** The names of the actions sent so far, in order. */
  names(): unknown[] {
    return this.sent.map((sent) => sent.action.name);
  }
}

/** A clock stopped at 2026-11-17T03:45:00Z. */
export const fixedClock: Clock = { now: () => new Date("2026-11-17T03:45:00Z") };

/** A `200` whose body is a response with `messages`. */
export function respond(...messages: unknown[]): ActionReply {
  return { status: 200, body: JSON.stringify({ fractal: "1.0", messages }) };
}

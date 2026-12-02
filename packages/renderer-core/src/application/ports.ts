/**
 * The ports the application layer needs from the outside world. Adapters implement them (a
 * fetch-based ActionSender in `src/adapters`); tests pass fakes.
 */

/** One action request: where it goes, with which headers, and the JSON body as text. */
export interface ActionRequest {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** What came back: any status, and the body as text. */
export interface ActionReply {
  readonly status: number;
  readonly body: string;
}

/**
 * Transports one action request. It only moves bytes: it resolves with whatever status the server
 * answers (never following a redirect) and rejects only when no answer arrives.
 */
export interface ActionSender {
  send(request: ActionRequest): Promise<ActionReply>;
}

/** The current time, injectable so action timestamps are testable. */
export interface Clock {
  now(): Date;
}

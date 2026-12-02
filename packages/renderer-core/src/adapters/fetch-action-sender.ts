import type { ActionReply, ActionRequest, ActionSender } from "../application/ports.ts";

/*
 * The core compiles without the DOM and Node type libraries, so it declares only the slice of the
 * Fetch API and timers it uses. Every JavaScript runtime the renderer targets (browsers, Node 18+,
 * Deno, Bun) provides them.
 */
declare const AbortController: new () => { readonly signal: AbortSignalLike; abort(reason?: unknown): void };
declare function setTimeout(handler: () => void, ms: number): unknown;
declare function clearTimeout(id: unknown): void;

/** The part of an `AbortSignal` the sender hands to fetch. */
export interface AbortSignalLike {
  readonly aborted: boolean;
}

/** The request options the sender passes to fetch. */
export interface FetchInit {
  readonly method: "POST";
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  readonly redirect: "manual";
  readonly signal: AbortSignalLike;
}

/** The part of a fetch `Response` the sender reads. */
export interface FetchResponse {
  readonly status: number;
  text(): Promise<string>;
}

/** A fetch function: `globalThis.fetch`, or any client with the same shape. */
export type FetchFunction = (url: string, init: FetchInit) => Promise<FetchResponse>;

/** How a {@link FetchActionSender} sends. */
export interface FetchActionSenderOptions {
  /** The fetch to send with; `globalThis.fetch`, read at send time, when absent. */
  readonly fetch?: FetchFunction;
  /**
   * How long to wait for the whole answer, status and body, in milliseconds. Default 30000, the
   * read timeout of the Android renderer.
   */
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * The default {@link ActionSender}: a `POST` through the Fetch API.
 *
 * It only transports. It resolves with whatever status the backend answers and the body as text,
 * and never follows a redirect (`redirect: "manual"`): a redirect could carry the user's values to
 * a host the application never configured, so it comes back as is (a browser reports an opaque
 * status 0) and the session reports it as an unexpected status. It rejects only when no answer
 * arrives: a network error, or no complete answer within the timeout, which also aborts the request.
 */
export class FetchActionSender implements ActionSender {
  readonly #fetch: FetchFunction | undefined;
  readonly #timeoutMs: number;

  constructor(options: FetchActionSenderOptions = {}) {
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError(`timeoutMs must be a positive number of milliseconds, found ${timeoutMs}`);
    this.#fetch = options.fetch;
    this.#timeoutMs = timeoutMs;
  }

  /** Sends `request.body` to `request.url` with `request.headers`, and returns the status and body. */
  async send(request: ActionRequest): Promise<ActionReply> {
    const fetch = this.#fetch ?? globalFetch();
    const controller = new AbortController();
    let timer: unknown;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const error = timeoutError(this.#timeoutMs);
        controller.abort(error);
        reject(error);
      }, this.#timeoutMs);
    });
    const exchange = async (): Promise<ActionReply> => {
      const response = await fetch(request.url, { method: "POST", headers: request.headers, body: request.body, redirect: "manual", signal: controller.signal });
      return { status: response.status, body: await response.text() };
    };
    try {
      // The race keeps the timeout even for a fetch that ignores the abort signal.
      return await Promise.race([exchange(), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}

/** `globalThis.fetch`, or an error when the runtime has none. */
function globalFetch(): FetchFunction {
  // Through `unknown`: with DOM types loaded (the React package compiles this source too) the global has its own `fetch` type.
  const fetch = (globalThis as unknown as { fetch?: FetchFunction }).fetch;
  if (typeof fetch !== "function") throw new Error("FetchActionSender: no global fetch; pass one in its options");
  return fetch;
}

/** The rejection of a request with no complete answer in time, named like the platform's `TimeoutError`. */
function timeoutError(timeoutMs: number): Error {
  const error = new Error(`No answer within ${timeoutMs} ms`);
  error.name = "TimeoutError";
  return error;
}

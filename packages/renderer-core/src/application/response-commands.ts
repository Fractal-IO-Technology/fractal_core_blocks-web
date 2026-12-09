import type { Screen } from "@fractalio/spec";

/**
 * What a response acts on (`@fractalio/spec` README, "Applying the response"). The screen that
 * hosts an ActionSession implements it.
 */
export interface ResponseTarget {
  /** Replaces the whole document shown with `document`; later actions carry its `screen_id`. */
  showScreen(document: Screen): void;
  /**
   * Replaces the first block, in document order, whose `id` is `blockId` with `block`, whole, and
   * leaves the rest of the screen as it is; tells the application when no block has that `id`.
   */
  replaceBlock(blockId: string, block: unknown): void;
  /** Hands `screenId` to the application, which opens that screen. */
  navigate(screenId: string): void;
  /** Hands `code` and `message` to the application. The screen stays as it is. */
  error(code: string, message: string): void;
}

/** One response message, ready to run against a target (the Command pattern). */
export interface ResponseCommand {
  execute(target: ResponseTarget): void;
}

/**
 * Turns the content of every message of one kind (the value under its single key) into a command.
 * Contents reach it already validated by the response schema.
 */
export interface ResponseCommandHandler {
  readonly kind: string;
  command(content: unknown): ResponseCommand;
}

/** `screen`: replace what is shown with the screen document. */
export const screenHandler: ResponseCommandHandler = {
  kind: "screen",
  command: (content) => ({ execute: (target) => target.showScreen(content as Screen) }),
};

/** `replace`: replace one block of the screen shown with the block the message carries. */
export const replaceHandler: ResponseCommandHandler = {
  kind: "replace",
  command: (content) => {
    const { block_id, block } = content as { block_id: string; block: unknown };
    return { execute: (target) => target.replaceBlock(block_id, block) };
  },
};

/** `navigate`: hand `screen_id` to the application. */
export const navigateHandler: ResponseCommandHandler = {
  kind: "navigate",
  command: (content) => {
    const { screen_id } = content as { screen_id: string };
    return { execute: (target) => target.navigate(screen_id) };
  },
};

/** `error`: hand `code` and `message` to the application. */
export const errorHandler: ResponseCommandHandler = {
  kind: "error",
  command: (content) => {
    const { code, message } = content as { code: string; message: string };
    return { execute: (target) => target.error(code, message) };
  },
};

/**
 * The handlers of response message kinds, keyed by kind: a new kind is a new handler, added with
 * `with`, and no existing code changes. Immutable.
 */
export class ResponseCommandRegistry {
  private readonly handlers: ReadonlyMap<string, ResponseCommandHandler>;

  private constructor(handlers: ReadonlyMap<string, ResponseCommandHandler>) {
    this.handlers = handlers;
  }

  /** A registry holding `handlers`; two for the same kind throw. */
  static of(...handlers: readonly ResponseCommandHandler[]): ResponseCommandRegistry {
    return handlers.reduce((registry, handler) => registry.with(handler), new ResponseCommandRegistry(new Map()));
  }

  /** A new registry with `handler` added; one already registered for its kind throws. */
  with(handler: ResponseCommandHandler): ResponseCommandRegistry {
    if (this.handlers.has(handler.kind)) throw new Error(`a response handler for the kind '${handler.kind}' is already registered`);
    return new ResponseCommandRegistry(new Map([...this.handlers, [handler.kind, handler]]));
  }

  /** The handler of `kind`, or `undefined`. */
  get(kind: string): ResponseCommandHandler | undefined {
    return this.handlers.get(kind);
  }

  /** The registered kinds, in registration order. */
  kinds(): string[] {
    return [...this.handlers.keys()];
  }
}

/** The handlers of the four message kinds of the contract: `screen`, `replace`, `navigate` and `error`. */
export const defaultResponseCommands: ResponseCommandRegistry = ResponseCommandRegistry.of(screenHandler, replaceHandler, navigateHandler, errorHandler);

/** The commands of a response, in message order, or why they cannot all be made. */
export type ResponsePlan = { readonly ok: true; readonly commands: readonly ResponseCommand[] } | { readonly ok: false; readonly reason: string };

/**
 * Makes the command of every message before any runs, so a message no handler knows leaves the
 * whole response unapplied. Each message is an object with one key, its kind.
 */
export function planResponse(messages: readonly Readonly<Record<string, unknown>>[], registry: ResponseCommandRegistry): ResponsePlan {
  const commands: ResponseCommand[] = [];
  for (const [index, message] of messages.entries()) {
    const [kind] = Object.keys(message);
    const handler = kind === undefined ? undefined : registry.get(kind);
    if (kind === undefined || handler === undefined) return { ok: false, reason: `messages.${index} has no handler for the kind '${kind ?? ""}'` };
    commands.push(handler.command(message[kind]));
  }
  return { ok: true, commands };
}

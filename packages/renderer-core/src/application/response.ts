import { fractalVersionSchema, responseSchema } from "@fractalio/spec";
import { rootBlockProblem } from "../domain/block-data.ts";
import { obj } from "../domain/values.ts";
import type { ResponseDocument } from "@fractalio/spec";

/** One message of a valid response: an object with exactly one of `screen`, `replace`, `navigate` or `error`. */
export type ResponseMessage = ResponseDocument["messages"][number];

/** A response body read whole: its messages in order, or why it is not a valid response. */
export type ParsedResponse = { readonly ok: true; readonly messages: readonly ResponseMessage[] } | { readonly ok: false; readonly reason: string };

/** The protocol major this renderer supports; any minor of it is accepted. */
export const SUPPORTED_MAJOR = 1;

/**
 * Reads the body of a `200` answer as a response document (`@fractalio/spec` `responseSchema`).
 *
 * The whole body is validated before anything is returned, so a response is applied entirely or
 * not at all. `fractal` must be of the supported major (a higher minor is accepted); other
 * top-level keys are transport data and ignored. A `screen` message is refused only for its own
 * envelope or its root block, and a `replace` message only for its own envelope or the block it
 * carries: a nested block of an unknown type, or a key this renderer does not know, is drawn the
 * way receivers must (skipped, ignored), as on Android.
 */
export function parseResponse(body: string): ParsedResponse {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return invalid("the body is not JSON");
  }
  const version = typeof json === "object" && json !== null ? (json as { fractal?: unknown }).fractal : undefined;
  if (typeof version === "string" && !fractalVersionSchema.safeParse(version).success) {
    return invalid(`unsupported 'fractal' version ${JSON.stringify(version)}; this renderer supports major version ${SUPPORTED_MAJOR}`);
  }
  // The spec's schema checks the envelope: version, message kinds, `navigate` and `error`, each
  // screen document's own keys and each `replace`'s own keys. It is closed all the way down, so each
  // block a message carries (a screen's root, a replace's block) is set aside (a stand-in takes its
  // place) and checked as receivers decode it (`rootBlockProblem`).
  const carried: { readonly at: string; readonly block: unknown }[] = [];
  const envelope = mapMessages(json, (message, index) => {
    const screen = obj(obj(message)?.screen);
    if (screen !== undefined) {
      carried.push({ at: `messages.${index}.screen.data`, block: screen.data });
      return { ...obj(message), screen: { ...screen, data: ROOT_STAND_IN } };
    }
    const replace = obj(obj(message)?.replace);
    if (replace !== undefined && "block" in replace) {
      carried.push({ at: `messages.${index}.replace.block`, block: replace.block });
      return { ...obj(message), replace: { ...replace, block: ROOT_STAND_IN } };
    }
    return message;
  });
  const result = responseSchema.safeParse(envelope);
  if (!result.success) {
    return invalid(result.error.issues.map((issue) => `${issue.path.map(String).join(".") || "(root)"}: ${issue.message}`).join("; "));
  }
  for (const { at, block } of carried) {
    const problem = rootBlockProblem(block);
    if (problem !== undefined) return invalid(`${at}: ${problem}`);
  }
  // Valid as checked above; the messages keep the blocks they carried.
  return { ok: true, messages: (json as { messages: readonly ResponseMessage[] }).messages };
}

/** A valid block that stands in for a block a message carries while the envelope is checked. */
const ROOT_STAND_IN = { type: "spacer", data: {} };

/** `json` with each entry of its `messages` array mapped; anything else unchanged. */
function mapMessages(json: unknown, map: (message: unknown, index: number) => unknown): unknown {
  const document = obj(json);
  return document !== undefined && Array.isArray(document.messages) ? { ...document, messages: document.messages.map(map) } : json;
}

function invalid(reason: string): ParsedResponse {
  return { ok: false, reason };
}

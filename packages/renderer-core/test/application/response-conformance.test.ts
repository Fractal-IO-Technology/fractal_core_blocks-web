import cases from "@fractalio/spec/conformance/1.0/response-cases.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { ActionSession, InputValues } from "../../src/application/index.ts";
import type { ActionFailure } from "../../src/application/index.ts";
import type { Applied } from "./fakes.ts";
import { answering, FakeClock, ok, RecordingTarget, tap } from "./fakes.ts";

/** What a target should record for each message of a valid response, in order. */
function expected(messages: readonly Readonly<Record<string, unknown>>[]): Applied[] {
  return messages.map((message): Applied => {
    if ("screen" in message) return { kind: "screen", document: message.screen as never };
    if ("replace" in message) {
      const { block_id, block } = message.replace as { block_id: string; block: unknown };
      return { kind: "replace", blockId: block_id, block };
    }
    if ("navigate" in message) return { kind: "navigate", screenId: (message.navigate as { screen_id: string }).screen_id };
    const error = message.error as { code: string; message: string };
    return { kind: "error", code: error.code, message: error.message };
  });
}

/** Feeds `response` as the `200` answer to one action and records what the session did. */
async function answerWith(response: unknown) {
  const target = new RecordingTarget();
  const failures: ActionFailure[] = [];
  const session = new ActionSession({
    url: "https://backend.example/actions",
    sender: answering(() => ok(response)),
    clock: new FakeClock(),
    values: new InputValues(),
    screenId: () => undefined,
    target,
    onFailure: (failure) => failures.push(failure),
  });
  session.fire(tap("confirm_booking"));
  await session.idle();
  return { applied: target.applied, failures };
}

describe("response-cases.json conformance (@fractalio/spec 1.0)", () => {
  const valid = cases.filter((c) => c.expect === "valid");
  const invalid = cases.filter((c) => c.expect === "invalid");

  it("has the 24 cases, 7 of them valid, this suite was written against", () => {
    expect(cases).toHaveLength(24);
    expect(valid).toHaveLength(7);
    expect(invalid).toHaveLength(17);
  });

  it.each(valid.map((c) => [c.id, c.response] as const))("applies %s, its messages in order", async (_id, response) => {
    const { applied, failures } = await answerWith(response);

    expect(failures).toEqual([]);
    expect(applied).toEqual(expected((response as { messages: Readonly<Record<string, unknown>>[] }).messages));
  });

  it.each(invalid.map((c) => [c.id, c.response] as const))("refuses %s as one invalid_response, applying nothing", async (_id, response) => {
    const { applied, failures } = await answerWith(response);

    expect(applied).toEqual([]);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.kind).toBe("invalid_response");
  });
});

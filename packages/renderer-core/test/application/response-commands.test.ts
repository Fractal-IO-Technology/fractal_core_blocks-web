import type { Screen } from "@fractalio/spec";
import { describe, expect, it } from "vitest";
import { defaultResponseCommands, planResponse, ResponseCommandRegistry } from "../../src/application/index.ts";
import type { ResponseCommandHandler } from "../../src/application/index.ts";
import { RecordingTarget } from "./fakes.ts";

const screen: Screen = { fractal: "1.0", screen_id: "done", data: { type: "text", data: { text: "Booking confirmed" } } };

function run(messages: readonly Readonly<Record<string, unknown>>[], registry = defaultResponseCommands): RecordingTarget {
  const target = new RecordingTarget();
  const plan = planResponse(messages, registry);
  if (!plan.ok) throw new Error(plan.reason);
  for (const command of plan.commands) command.execute(target);
  return target;
}

describe("response commands", () => {
  it("a screen message replaces the whole document shown", () => {
    expect(run([{ screen }]).applied).toEqual([{ kind: "screen", document: screen }]);
  });

  it("a navigate message hands the screen_id to the application", () => {
    expect(run([{ navigate: { screen_id: "confirmation" } }]).applied).toEqual([{ kind: "navigate", screenId: "confirmation" }]);
  });

  it("an error message hands the code and the message to the application", () => {
    expect(run([{ error: { code: "sold_out", message: "Sold out." } }]).applied).toEqual([{ kind: "error", code: "sold_out", message: "Sold out." }]);
  });

  it("runs the commands in the order of the messages", () => {
    const applied = run([{ error: { code: "c", message: "m" } }, { screen }, { navigate: { screen_id: "next" } }]).applied;

    expect(applied.map((entry) => entry.kind)).toEqual(["error", "screen", "navigate"]);
  });

  it("a replace message hands the block id and the block to the target", () => {
    const block = { type: "text", data: { id: "greeting", text: "Hello, Joni." } };
    expect(run([{ replace: { block_id: "greeting", block } }]).applied).toEqual([{ kind: "replace", blockId: "greeting", block }]);
  });

  it("knows the four kinds of the contract", () => {
    expect(defaultResponseCommands.kinds()).toEqual(["screen", "replace", "navigate", "error"]);
  });

  it("takes a new kind without touching the built-in ones", () => {
    const shown: string[] = [];
    const toast: ResponseCommandHandler = { kind: "toast", command: (content) => ({ execute: () => shown.push(String(content)) }) };
    const registry = defaultResponseCommands.with(toast);

    const applied = run([{ toast: "Saved" }, { navigate: { screen_id: "next" } }], registry).applied;

    expect(shown).toEqual(["Saved"]);
    expect(applied).toEqual([{ kind: "navigate", screenId: "next" }]);
    expect(defaultResponseCommands.get("toast")).toBeUndefined();
  });

  it("refuses two handlers for one kind", () => {
    const again: ResponseCommandHandler = { kind: "navigate", command: () => ({ execute: () => undefined }) };

    expect(() => defaultResponseCommands.with(again)).toThrow(/navigate/);
    expect(() => ResponseCommandRegistry.of(again, again)).toThrow(/navigate/);
  });

  it("plans nothing when one message has no handler, so nothing of the response is applied", () => {
    const plan = planResponse([{ navigate: { screen_id: "next" } }, { toast: "Saved" }], defaultResponseCommands);

    expect(plan).toEqual({ ok: false, reason: "messages.1 has no handler for the kind 'toast'" });
  });
});

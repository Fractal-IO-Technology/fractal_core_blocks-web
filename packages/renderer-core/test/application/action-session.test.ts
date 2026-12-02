import type { Screen } from "@fractalio/spec";
import { describe, expect, it } from "vitest";
import { ActionSession, InputValues } from "../../src/application/index.ts";
import type { ActionFailure, ActionSessionOptions } from "../../src/application/index.ts";
import { answering, FakeClock, FakeSender, navigateTo, ok, RecordingTarget, tap } from "./fakes.ts";

const URL = "https://backend.example/actions";
const screen: Screen = { fractal: "1.0", screen_id: "confirmed", data: { type: "text", data: { text: "Booking confirmed" } } };

/** A session over fakes; the screen id follows the last screen a response showed. */
function setup(overrides: Partial<ActionSessionOptions> = {}) {
  const sender = new FakeSender();
  const clock = new FakeClock();
  const values = new InputValues();
  const target = new RecordingTarget();
  const failures: ActionFailure[] = [];
  let screenId: string | undefined = "booking";
  const session = new ActionSession({
    url: URL,
    sender,
    clock,
    values,
    screenId: () => screenId,
    target: {
      showScreen: (document) => {
        screenId = document.screen_id;
        target.showScreen(document);
      },
      replaceBlock: (blockId, block) => target.replaceBlock(blockId, block),
      navigate: (id) => target.navigate(id),
      error: (code, message) => target.error(code, message),
    },
    onFailure: (failure) => failures.push(failure),
    ...overrides,
  });
  return {
    sender,
    clock,
    values,
    target,
    failures,
    session,
    setScreenId: (id: string | undefined) => {
      screenId = id;
    },
  };
}

describe("ActionSession: what is sent", () => {
  it("posts the action message as JSON to the configured URL", async () => {
    const { sender, session } = setup();

    session.fire(tap("confirm_booking", "confirm_button", { flight: "UA-402" }));
    const { request, message } = await sender.nth(0);

    expect(request.url).toBe(URL);
    expect(request.headers).toEqual({ "Content-Type": "application/json" });
    expect(message).toEqual({
      fractal: "1.0",
      action: {
        name: "confirm_booking",
        screen_id: "booking",
        source_block_id: "confirm_button",
        event_type: "on_tap",
        timestamp: "2026-11-17T03:45:00Z",
        context: { flight: "UA-402" },
      },
    });
  });

  it("asks for the application's headers on every request", async () => {
    let calls = 0;
    const { sender, session } = setup({ headers: () => ({ Authorization: `Bearer token-${++calls}` }) });

    session.fire(tap("a"));
    (await sender.nth(0)).answer(navigateTo("x"));
    session.fire(tap("b"));
    const second = await sender.nth(1);

    expect(calls).toBe(2);
    expect(sender.requests[0]?.request.headers).toEqual({ Authorization: "Bearer token-1", "Content-Type": "application/json" });
    expect(second.request.headers).toEqual({ Authorization: "Bearer token-2", "Content-Type": "application/json" });
  });

  it("forces the JSON content type, dropping one the application set in any case", async () => {
    const { sender, session } = setup({ headers: () => ({ "content-type": "text/plain", "CONTENT-TYPE": "text/xml", "X-Trace": "1" }) });

    session.fire(tap("a"));

    expect((await sender.nth(0)).request.headers).toEqual({ "X-Trace": "1", "Content-Type": "application/json" });
  });

  it("reads the values, the screen id and the time when the event fires, not when it is sent", async () => {
    const { sender, clock, values, session, setScreenId } = setup();
    let name = "Alex";
    values.register("passenger_name", () => name);

    session.fire(tap("first"));
    const first = await sender.nth(0);
    name = "Alex Rosario";
    clock.current = new Date("2026-11-17T03:46:00.250Z");
    session.fire(tap("second"));
    name = "Sam";
    clock.current = new Date("2026-11-17T03:50:00Z");
    setScreenId("elsewhere");
    first.answer(navigateTo("x"));
    const second = await sender.nth(1);

    expect(first.message).toMatchObject({ action: { screen_id: "booking", timestamp: "2026-11-17T03:45:00Z", values: { passenger_name: "Alex" } } });
    expect(second.message).toMatchObject({ action: { screen_id: "booking", timestamp: "2026-11-17T03:46:00.250Z", values: { passenger_name: "Alex Rosario" } } });
  });

  it("sends the values it is given with an event instead of reading them, and the target block id", async () => {
    const { sender, values, session } = setup();
    values.register("name", () => "now");

    session.fire({ ...tap("hello_greet"), targetBlockId: "greeting" }, { values: { name: "when it fired" } });
    session.fire(tap("plain"), { values: undefined });
    const [first, second] = [await sender.nth(0), await sender.nth(0)];
    first.answer(navigateTo("x"));
    const third = await sender.nth(1);

    expect(second).toBe(first);
    expect(first.message).toMatchObject({ action: { name: "hello_greet", target_block_id: "greeting", values: { name: "when it fired" } } });
    expect((third.message as { action: Record<string, unknown> }).action).not.toHaveProperty("values");
  });

  it("sends no values when no input is registered", async () => {
    const { sender, session } = setup();

    session.fire(tap("a"));

    expect((await sender.nth(0)).message).not.toHaveProperty("action.values");
  });
});

describe("ActionSession: one action at a time", () => {
  it("sends the next action only after the previous one was answered, in firing order", async () => {
    const { sender, session } = setup();

    session.fire(tap("a"));
    session.fire(tap("b"));
    session.fire(tap("c"));
    const a = await sender.nth(0);
    await Promise.resolve();
    expect(sender.requests).toHaveLength(1);

    a.answer(navigateTo("x"));
    const b = await sender.nth(1);
    expect(sender.requests).toHaveLength(2);
    b.answer(navigateTo("y"));
    (await sender.nth(2)).answer(navigateTo("z"));
    await session.idle();

    expect(sender.requests.map((r) => (r.message as { action: { name: string } }).action.name)).toEqual(["a", "b", "c"]);
  });

  it("applies every message of an answer before it sends the next action", async () => {
    const { sender, target, session } = setup();

    session.fire(tap("a"));
    session.fire(tap("b"));
    (await sender.nth(0)).answer(ok({ fractal: "1.0", messages: [{ screen }, { navigate: { screen_id: "next" } }] }));
    await sender.nth(1);

    expect(target.applied).toEqual([
      { kind: "screen", document: screen },
      { kind: "navigate", screenId: "next" },
    ]);
  });

  it("carries the screen_id of a screen a response showed in the actions fired after it", async () => {
    const { sender, session } = setup();

    session.fire(tap("a"));
    (await sender.nth(0)).answer(ok({ fractal: "1.0", messages: [{ screen }] }));
    await session.idle();
    session.fire(tap("b"));

    expect((await sender.nth(1)).message).toMatchObject({ action: { screen_id: "confirmed" } });
  });

  it("is idle at once when nothing is pending", async () => {
    await expect(setup().session.idle()).resolves.toBeUndefined();
  });
});

describe("ActionSession: failures apply nothing and the queue goes on", () => {
  it.each([302, 404, 500, 201])("reports a status %i as unexpected_status", async (status) => {
    const { sender, target, failures, session } = setup();

    session.fire(tap("a"));
    session.fire(tap("b"));
    (await sender.nth(0)).answer({ status, body: JSON.stringify({ fractal: "1.0", messages: [{ screen }] }) });
    (await sender.nth(1)).answer(navigateTo("next"));
    await session.idle();

    expect(failures).toEqual([{ kind: "unexpected_status", status }]);
    expect(target.applied).toEqual([{ kind: "navigate", screenId: "next" }]);
  });

  it("reports a rejected send as no_response with its cause", async () => {
    const { sender, target, failures, session } = setup();
    const cause = new Error("offline");

    session.fire(tap("a"));
    session.fire(tap("b"));
    (await sender.nth(0)).fail(cause);
    (await sender.nth(1)).answer(navigateTo("next"));
    await session.idle();

    expect(failures).toEqual([{ kind: "no_response", cause }]);
    expect(target.applied).toEqual([{ kind: "navigate", screenId: "next" }]);
  });

  it("reports a 200 with an invalid body as invalid_response, applying none of its messages", async () => {
    const { sender, target, failures, session } = setup();

    session.fire(tap("a"));
    session.fire(tap("b"));
    (await sender.nth(0)).answer(ok({ fractal: "1.0", messages: [{ screen }, { navigate: {} }] }));
    (await sender.nth(1)).answer(navigateTo("next"));
    await session.idle();

    expect(failures).toHaveLength(1);
    expect(failures[0]?.kind).toBe("invalid_response");
    expect(target.applied).toEqual([{ kind: "navigate", screenId: "next" }]);
  });

  it("reports headers that throw as no_response and sends nothing for that action", async () => {
    const cause = new Error("no token");
    let first = true;
    const { sender, failures, session } = setup({
      headers: () => {
        if (first) {
          first = false;
          throw cause;
        }
        return {};
      },
    });

    session.fire(tap("a"));
    session.fire(tap("b"));
    const b = await sender.nth(0);

    expect(failures).toEqual([{ kind: "no_response", cause }]);
    expect(b.message).toMatchObject({ action: { name: "b" } });
  });

  it("works with a sender that answers at once", async () => {
    const sender = answering(() => navigateTo("next"));
    const { target, session } = setup({ sender });

    session.fire(tap("a"));
    session.fire(tap("b"));
    await session.idle();

    expect(sender.requests).toHaveLength(2);
    expect(target.applied).toHaveLength(2);
  });
});

describe("ActionSession: dispose", () => {
  it("drops the pending actions and ignores the reply in flight", async () => {
    const { sender, target, failures, session } = setup();

    session.fire(tap("a"));
    session.fire(tap("b"));
    const a = await sender.nth(0);
    session.dispose();
    a.answer(ok({ fractal: "1.0", messages: [{ screen }] }));
    await session.idle();
    session.fire(tap("c"));
    await Promise.resolve();

    expect(sender.requests).toHaveLength(1);
    expect(target.applied).toEqual([]);
    expect(failures).toEqual([]);
  });

  it("ignores a failure that arrives after dispose", async () => {
    const { sender, failures, session } = setup();

    session.fire(tap("a"));
    const a = await sender.nth(0);
    session.dispose();
    a.fail(new Error("offline"));
    await session.idle();

    expect(failures).toEqual([]);
  });

  it("is idle once disposed, even while a reply never arrives", async () => {
    const { sender, session } = setup();

    session.fire(tap("a"));
    await sender.nth(0);
    const idle = session.idle();
    session.dispose();

    await expect(idle).resolves.toBeUndefined();
  });
});

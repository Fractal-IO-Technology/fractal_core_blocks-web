import { describe, expect, it, vi } from "vitest";
import { ActionScreenState, applySet, blockAt, blockDataOf, connectActionSession, connectEventBus, EventBus, systemClock } from "../src/index.ts";
import type { ActionRequest, ActionSender, BlockFailure, BusEvent, ScreenDocument } from "../src/index.ts";

describe("the README's listening example", () => {
  // As in the README:
  const column = {
    type: "column",
    data: {
      children: [
        { type: "text_field", data: { id: "name" } },
        { type: "text_button", data: { text: "Greet", events: [{ event_id: "hello_greet", event_type: "on_tap", local: true }] } },
        {
          type: "text",
          data: { id: "greeting", text: "Hello.", listens: [{ event_id: "hello_greet", event_type: "on_tap", set: { text: { $format: "Hello, {values.name}." } } }] },
        },
      ],
    },
  };

  it("greets with the typed name on a local tap, posting nothing, and takes the app's events", async () => {
    const requests: ActionRequest[] = [];
    const sender: ActionSender = { send: (request) => (requests.push(request), Promise.resolve({ status: 500, body: "" })) };
    const blockFailures: BlockFailure[] = [];
    const seen: BusEvent[] = [];
    const greeting = (state: ActionScreenState) => blockDataOf(blockAt(state.block, [{ key: "children", index: 2 }]))?.text;

    // As in the README:
    const state = new ActionScreenState({ fractal: "1.0", screen_id: "home", data: column } as ScreenDocument);
    const connection = connectActionSession(state, {
      url: "https://api.example.com/fractal/actions",
      sender,
      clock: systemClock,
      onNavigate: vi.fn(),
      onError: vi.fn(),
      onFailure: vi.fn(),
      onBlockFailure: (failure) => blockFailures.push(failure),
    });
    const events = new EventBus();
    const leave = connectEventBus(state, events);
    events.observe((event) => seen.push(event));

    state.interact([{ key: "children", index: 0 }], { kind: "edit", text: "Joni" });
    state.interact([{ key: "children", index: 1 }], { kind: "gesture", gesture: "on_tap" });
    expect(greeting(state)).toBe("Hello, Joni.");

    state.interact([{ key: "children", index: 0 }], { kind: "edit", text: "Sam" });
    events.post({ event_id: "hello_greet", event_type: "on_tap" }, { screenId: "home" });
    expect(greeting(state)).toBe("Hello, Sam.");

    leave();
    await connection.idle();
    connection.disconnect();
    expect(requests).toEqual([]);
    expect(blockFailures).toEqual([]);
    expect(seen.map((event) => event.origin)).toEqual(["block", "application"]);
  });

  it("applies a set as a pure function with applySet", () => {
    const text = { type: "text", data: { id: "greeting", text: "Hello." } };
    expect(applySet(text, { text: { $format: "Hello, {event.name}." } }, { event: { name: "Joni" } })).toEqual({ ok: true, block: { type: "text", data: { id: "greeting", text: "Hello, Joni." } } });
  });
});

import type { Screen } from "@fractalio/spec";
import { describe, expect, it, vi } from "vitest";
import { ActionScreenState, blockAt, connectActionSession } from "../../src/application/index.ts";
import type { ActionFailure, BlockPath } from "../../src/application/index.ts";
import type { FiredEvent } from "../../src/domain/events.ts";
import { FakeClock, FakeSender, navigateTo, ok } from "./fakes.ts";

const onChange = { event_id: "agree_changed", event_type: "on_change", event_data: { field: "agree" } } as const;
const confirm = { type: "text_button", data: { id: "confirm", text: "Confirm", events: [{ event_id: "confirm_booking", event_type: "on_tap" }] } };
const nameField = { type: "text_field", data: { id: "passenger_name", text: "Alex" } };
const agreeBox = { type: "check_box", data: { id: "agree", events: [onChange] } };
const anonymousBox = { type: "check_box", data: {} };

/** A screen document holding `data`; block JSON is loosely typed here, as screens arrive. */
const screenOf = (data: unknown, screenId?: string): Screen => ({ fractal: "1.0", ...(screenId === undefined ? {} : { screen_id: screenId }), data }) as Screen;

const booking = screenOf({ type: "column", data: { children: [nameField, agreeBox, anonymousBox, confirm] } }, "booking");
const confirmed = screenOf({ type: "text_field", data: { id: "note" } }, "confirmed");

const NAME: BlockPath = [{ key: "children", index: 0 }];
const AGREE: BlockPath = [{ key: "children", index: 1 }];
const ANONYMOUS: BlockPath = [{ key: "children", index: 2 }];
const CONFIRM: BlockPath = [{ key: "children", index: 3 }];
const TAP = { kind: "gesture", gesture: "on_tap" } as const;

describe("ActionScreenState: the screen shown and its block state", () => {
  it("shows the document it starts with, unpatched", () => {
    const state = new ActionScreenState(booking);
    expect(state.document).toBe(booking);
    expect(state.screenId).toBe("booking");
    expect(state.block).toBe(booking.data);
  });

  it("applies an interaction as a data patch over the block it hit, and tells subscribers", () => {
    const state = new ActionScreenState(booking);
    const changed = vi.fn();
    state.subscribe(changed);

    state.interact(AGREE, TAP);
    state.interact(NAME, { kind: "edit", text: "Alex R" });

    expect(blockAt(state.block, AGREE)).toStrictEqual({ type: "check_box", data: { id: "agree", events: [onChange], is_checked: true } });
    expect(blockAt(state.block, NAME)).toStrictEqual({ type: "text_field", data: { id: "passenger_name", text: "Alex R" } });
    expect(state.document).toBe(booking);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("fires the events an interaction posts, with the block's id, after the patch", () => {
    const state = new ActionScreenState(booking);
    const fired: Array<{ readonly fired: FiredEvent; readonly agree: unknown }> = [];
    state.onFire((event) => fired.push({ fired: event, agree: state.values.snapshot()?.agree }));

    const returned = state.interact(AGREE, TAP);

    expect(returned).toStrictEqual([{ event: onChange, sourceBlockId: "agree" }]);
    expect(fired).toStrictEqual([{ fired: { event: onChange, sourceBlockId: "agree" }, agree: true }]);
  });

  it("fires an event of a block with no id without a source block id", () => {
    const state = new ActionScreenState(screenOf({ type: "text_button", data: { events: [{ event_id: "go", event_type: "on_tap" }] } }));
    expect(state.interact([], TAP)).toStrictEqual([{ event: { event_id: "go", event_type: "on_tap" } }]);
  });

  it("reads every input with an id at its current value, and leaves the rest out", () => {
    const state = new ActionScreenState(booking);
    expect(state.values.snapshot()).toStrictEqual({ passenger_name: "Alex", agree: false });

    state.interact(NAME, { kind: "edit", text: "Sam" });
    state.interact(ANONYMOUS, TAP);
    expect(state.values.snapshot()).toStrictEqual({ passenger_name: "Sam", agree: false });
  });

  it("does nothing for an interaction the block does not respond to, and says so", () => {
    const state = new ActionScreenState(booking);
    const changed = vi.fn();
    state.subscribe(changed);
    const disabled = new ActionScreenState(screenOf({ type: "check_box", data: { is_enabled: false, events: [onChange] } }));

    expect(state.responds(NAME, TAP)).toBe(false);
    expect(state.interact(NAME, TAP)).toStrictEqual([]);
    expect(disabled.responds([], TAP)).toBe(false);
    expect(disabled.interact([], TAP)).toStrictEqual([]);
    expect(state.responds(CONFIRM, TAP)).toBe(true);
    expect(state.responds([{ key: "nothing" }], TAP)).toBe(false);
    expect(changed).not.toHaveBeenCalled();
  });

  it("replaces the document, dropping every patch and the old inputs, and counts the replacement", () => {
    const state = new ActionScreenState(booking);
    const changed = vi.fn();
    state.subscribe(changed);
    state.interact(AGREE, TAP);

    state.replace(confirmed);

    expect(state.document).toBe(confirmed);
    expect(state.block).toBe(confirmed.data);
    expect(state.screenId).toBe("confirmed");
    expect(state.revision).toBe(1);
    expect(state.values.snapshot()).toStrictEqual({ note: "" });
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("shows a document the application passes only when it differs from the one it passed last", () => {
    const state = new ActionScreenState(booking);
    state.interact(AGREE, TAP);

    expect(state.show(JSON.parse(JSON.stringify(booking)) as Screen)).toBe(false);
    expect(state.values.snapshot()?.agree).toBe(true);

    expect(state.show(confirmed)).toBe(true);
    expect(state.document).toBe(confirmed);
    expect(state.revision).toBe(1);
    expect(state.values.snapshot()).toStrictEqual({ note: "" });
  });

  it("stops telling a listener that unsubscribed", () => {
    const state = new ActionScreenState(booking);
    const changed = vi.fn();
    const fired = vi.fn();
    state.subscribe(changed)();
    state.onFire(fired)();
    state.interact(AGREE, TAP);
    expect(changed).not.toHaveBeenCalled();
    expect(fired).not.toHaveBeenCalled();
  });
});

describe("connectActionSession: posting the screen's actions", () => {
  function setup() {
    const state = new ActionScreenState(booking);
    const sender = new FakeSender();
    const onNavigate = vi.fn();
    const onError = vi.fn();
    const failures: ActionFailure[] = [];
    const events: FiredEvent[] = [];
    const connection = connectActionSession(state, {
      url: "https://backend.example/actions",
      headers: () => ({ Authorization: "Bearer t" }),
      sender,
      clock: new FakeClock(),
      onNavigate,
      onError,
      onFailure: (failure) => failures.push(failure),
      onEvent: (fired) => events.push(fired),
    });
    return { state, sender, onNavigate, onError, failures, events, connection };
  }

  it("posts the action of a fired event with the screen id and the values when it fired", async () => {
    const { state, sender, events } = setup();

    state.interact(CONFIRM, TAP);
    state.interact(NAME, { kind: "edit", text: "typed after" });
    const { request, message } = await sender.nth(0);

    expect(request.url).toBe("https://backend.example/actions");
    expect(request.headers).toStrictEqual({ Authorization: "Bearer t", "Content-Type": "application/json" });
    expect(message).toStrictEqual({
      fractal: "1.0",
      action: {
        name: "confirm_booking",
        screen_id: "booking",
        source_block_id: "confirm",
        event_type: "on_tap",
        timestamp: "2026-11-17T03:45:00Z",
        values: { passenger_name: "Alex", agree: false },
      },
    });
    expect(events).toStrictEqual([{ event: confirm.data.events[0], sourceBlockId: "confirm" }]);
  });

  it("shows the screen a response brings; later actions carry its screen_id", async () => {
    const { state, sender, connection } = setup();

    state.interact(CONFIRM, TAP);
    (await sender.nth(0)).answer(ok({ fractal: "1.0", messages: [{ screen: confirmed }] }));
    await connection.idle();

    expect(state.document).toStrictEqual(confirmed);
    expect(state.revision).toBe(1);
  });

  it("hands navigate and error messages to the application, and reports a failure", async () => {
    const { state, sender, onNavigate, onError, failures, connection } = setup();

    state.interact(CONFIRM, TAP);
    (await sender.nth(0)).answer(ok({ fractal: "1.0", messages: [{ error: { code: "sold_out", message: "Sold out" } }, { navigate: { screen_id: "home" } }] }));
    state.interact(CONFIRM, TAP);
    (await sender.nth(1)).answer({ status: 500, body: "" });
    await connection.idle();

    expect(onError).toHaveBeenCalledWith("sold_out", "Sold out");
    expect(onNavigate).toHaveBeenCalledWith("home");
    expect(failures).toStrictEqual([{ kind: "unexpected_status", status: 500 }]);
    expect(state.document).toBe(booking);
  });

  it("sends one action at a time, in firing order", async () => {
    const { state, sender } = setup();

    state.interact(CONFIRM, TAP);
    state.interact(AGREE, TAP);
    const first = await sender.nth(0);
    expect(sender.requests).toHaveLength(1);
    first.answer(navigateTo("x"));
    const second = await sender.nth(1);

    expect((second.message as { action: { name: string; values: unknown } }).action).toMatchObject({ name: "agree_changed", values: { agree: true } });
  });

  it("stops firing and drops the queue once disconnected", async () => {
    const { state, sender, onNavigate, events, connection } = setup();

    state.interact(CONFIRM, TAP);
    state.interact(CONFIRM, TAP);
    const first = await sender.nth(0);
    connection.disconnect();
    first.answer(navigateTo("x"));
    state.interact(CONFIRM, TAP);
    await connection.idle();

    expect(sender.requests).toHaveLength(1);
    expect(onNavigate).not.toHaveBeenCalled();
    expect(events).toHaveLength(2);
  });
});

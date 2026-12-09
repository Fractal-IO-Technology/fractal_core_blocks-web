import type { Screen } from "@fractalio/spec";
import { describe, expect, it, vi } from "vitest";
import { ActionScreenState, blockAt, blockDataOf, connectActionSession } from "../../src/application/index.ts";
import type { BlockFailure, BlockPath, ScreenAction } from "../../src/application/index.ts";
import type { FiredEvent } from "../../src/domain/events.ts";
import { FakeClock, FakeSender, ok } from "./fakes.ts";

/** A screen document holding `data`; block JSON is loosely typed here, as screens arrive. */
const screenOf = (data: unknown, screenId?: string): Screen => ({ fractal: "1.0", ...(screenId === undefined ? {} : { screen_id: screenId }), data }) as Screen;
const column = (...children: unknown[]) => ({ type: "column", data: { children } });
const at = (index: number): BlockPath => [{ key: "children", index }];
const TAP = { kind: "gesture", gesture: "on_tap" } as const;

const greet = { event_id: "hello_greet", event_type: "on_tap" } as const;
const greetButton = (local?: true) => ({ type: "text_button", data: { id: "greet_button", text: "Greet", events: [{ ...greet, ...(local ? { local } : {}) }] } });
const nameField = { type: "text_field", data: { id: "name", text: "Joni" } };
const greeting = (...listens: unknown[]) => ({ type: "text", data: { id: "greeting", text: "Hello.", listens } });

/** A state over `document`, recording the actions it posts, the events it fires and the failures it reports. */
function watch(document: Screen) {
  const state = new ActionScreenState(document);
  const actions: ScreenAction[] = [];
  const fired: FiredEvent[] = [];
  const failures: BlockFailure[] = [];
  state.onAction((action) => actions.push(action));
  state.onFire((event) => fired.push(event));
  state.onBlockFailure((failure) => failures.push(failure));
  const dataAt = (path: BlockPath) => blockDataOf(blockAt(state.block, path));
  return { state, actions, fired, failures, dataAt };
}

describe("ActionScreenState: who receives an event", () => {
  it("posts the action of an event that is not local, and none for a local one; observers see both", () => {
    const posted = watch(screenOf(column(greetButton())));
    const local = watch(screenOf(column(greetButton(true))));

    posted.state.interact(at(0), TAP);
    local.state.interact(at(0), TAP);

    expect(posted.actions).toEqual([{ fired: { event: greet, sourceBlockId: "greet_button" }, values: undefined }]);
    expect(local.actions).toEqual([]);
    expect(local.fired).toEqual([{ event: { ...greet, local: true }, sourceBlockId: "greet_button" }]);
  });

  it("lets every listening block handle a local event: its set is applied", () => {
    const { state, dataAt } = watch(screenOf(column(greetButton(true), nameField, greeting({ ...greet, set: { text: { $format: "Hello, {values.name}." } } }))));

    state.interact(at(0), TAP);

    expect(dataAt(at(2))?.text).toBe("Hello, Joni.");
  });

  it("matches the event_id and the event_type both", () => {
    const { state, dataAt } = watch(
      screenOf(column(greetButton(true), greeting({ event_id: "hello_greet", event_type: "on_double_tap", set: { text: "no" } }, { event_id: "other", event_type: "on_tap", set: { text: "no" } }))),
    );

    state.interact(at(0), TAP);

    expect(dataAt(at(1))?.text).toBe("Hello.");
  });
});

describe("ActionScreenState: what a listening block does", () => {
  it("applies every matching set in declared order, then asks for one action, after the event's own", () => {
    const listener = greeting({ ...greet, set: { text: "First" }, request: true }, { ...greet, set: { text: "Second" } }, { ...greet, request: true });
    const { state, actions, dataAt } = watch(screenOf(column(greetButton(), listener)));

    state.interact(at(0), TAP);

    expect(dataAt(at(1))?.text).toBe("Second");
    expect(actions.map((action) => action.fired)).toEqual([
      { event: greet, sourceBlockId: "greet_button" },
      { event: greet, sourceBlockId: "greet_button", targetBlockId: "greeting" },
    ]);
  });

  it("handles the listening blocks in document order, a request without target_block_id for a block with no id", () => {
    const anonymous = { type: "text", data: { text: "Anonymous", listens: [{ ...greet, request: true }] } };
    const nested = column({ type: "text", data: { id: "inner", text: "Inner", listens: [{ ...greet, request: true }] } });
    const { state, actions } = watch(screenOf(column(greetButton(true), anonymous, nested, greeting({ ...greet, request: true }))));

    state.interact(at(0), TAP);

    expect(actions.map((action) => action.fired.targetBlockId)).toEqual([undefined, "inner", "greeting"]);
    expect(actions[0]?.fired).not.toHaveProperty("targetBlockId");
  });

  it("reads values when the event fires, before any set, for every action of the event", () => {
    const clearing = { type: "text_field", data: { id: "name", text: "Joni", listens: [{ ...greet, set: { text: "" }, request: true }] } };
    const { state, actions, dataAt } = watch(screenOf(column(greetButton(), clearing)));

    state.interact(at(0), TAP);

    expect(dataAt(at(1))?.text).toBe("");
    expect(state.values.snapshot()).toEqual({ name: "" });
    expect(actions.map((action) => action.values)).toEqual([{ name: "Joni" }, { name: "Joni" }]);
  });

  it("reads the event's data in a set: a block event's event_data", () => {
    const button = { type: "text_button", data: { text: "Pick", events: [{ ...greet, local: true, event_data: { city: { name: "Rosario" } } }] } };
    const { state, dataAt } = watch(screenOf(column(button, greeting({ ...greet, set: { text: { $value: "event.city.name" } } }))));

    state.interact(at(0), TAP);

    expect(dataAt(at(1))?.text).toBe("Rosario");
  });

  it("changes only the listening block, and handling the event fires no event", () => {
    const listener = { type: "text_button", data: { id: "greeting", text: "Hi", events: [{ ...greet }], listens: [{ ...greet, set: { text: "Done" } }] } };
    const { state, fired, actions } = watch(screenOf(column(greetButton(true), listener)));

    state.interact(at(0), TAP);

    expect(fired).toHaveLength(1);
    expect(actions).toEqual([]);
    expect(blockAt(state.block, at(0))).toEqual(greetButton(true));
  });

  it("keeps listens and every key the set does not name, and tells subscribers", () => {
    const listens = [{ ...greet, set: { text: "Done" } }];
    const { state, dataAt } = watch(screenOf(column(greetButton(true), { type: "text", data: { id: "greeting", text: "Hi", corner_radius: 4, listens } })));
    const changed = vi.fn();
    state.subscribe(changed);

    state.interact(at(0), TAP);

    expect(dataAt(at(1))).toEqual({ id: "greeting", text: "Done", corner_radius: 4, listens });
    expect(changed).toHaveBeenCalled();
    expect(state.revision).toBe(0);
  });

  it("handles a listening block inside a block a set rebuilt as the block now on screen, once", () => {
    const fresh = { type: "text", data: { id: "fresh", text: "New", listens: [{ ...greet, set: { text: "Handled" }, request: true }] } };
    const old = { type: "text", data: { id: "old", text: "Old", listens: [{ ...greet, set: { text: "Never" } }] } };
    const results = { type: "column", data: { id: "results", children: [old], listens: [{ ...greet, set: { children: [fresh] } }] } };
    const { state, actions, dataAt } = watch(screenOf(column(greetButton(true), results)));

    state.interact(at(0), TAP);

    expect(dataAt([...at(1), { key: "children", index: 0 }])).toMatchObject({ id: "fresh", text: "Handled" });
    expect(actions.map((action) => action.fired.targetBlockId)).toEqual(["fresh"]);
  });
});

describe("ActionScreenState: a set that fails", () => {
  it("applies nothing to that block and reports the failure with its code and the block's id; the rest goes on", () => {
    const failing = greeting({ ...greet, set: { text: { $value: "values.missing" } } }, { ...greet, set: { corner_radius: 3 } }, { ...greet, request: true });
    const after = { type: "text", data: { id: "after", text: "x", listens: [{ ...greet, set: { text: "Updated" } }] } };
    const { state, failures, actions, dataAt } = watch(screenOf(column(greetButton(true), failing, after)));

    state.interact(at(0), TAP);

    expect(failures).toEqual([
      { kind: "set_failed", blockId: "greeting", error: { code: "SET_PATH_NOT_FOUND", message: 'No value at "values.missing" in the values or the event.', path: "values.missing" } },
    ]);
    expect(dataAt(at(1))).toMatchObject({ text: "Hello.", corner_radius: 3 });
    expect(dataAt(at(2))?.text).toBe("Updated");
    expect(actions.map((action) => action.fired.targetBlockId)).toEqual(["greeting"]);
  });

  it("reports SET_TYPE_MISMATCH for a block that would not be valid, and SET_FORMAT_INVALID and SET_NOT_TEXT", () => {
    const anonymous = (set: unknown) => ({ type: "text", data: { text: "Hi", listens: [{ ...greet, set }] } });
    const { state, failures } = watch(screenOf(column(greetButton(true), anonymous({ text: 7 }), anonymous({ text: { $format: "Hello }" } }), anonymous({ text: { $format: "{event}" } }))));

    state.interact(at(0), TAP);

    expect(failures.map((failure) => (failure.kind === "set_failed" ? [failure.error.code, failure.blockId] : failure.kind))).toEqual([
      ["SET_TYPE_MISMATCH", undefined],
      ["SET_FORMAT_INVALID", undefined],
      ["SET_NOT_TEXT", undefined],
    ]);
    expect(failures[0]).not.toHaveProperty("blockId");
  });
});

describe("ActionScreenState: a set keeps what the user typed or chose", () => {
  const typed = (state: ActionScreenState, path: BlockPath, text: string) => state.interact(path, { kind: "edit", text });

  it("keeps the typed text of a listening input with an id, unless the set names its value key", () => {
    const field = (id: string | undefined, set: unknown) => ({ type: "text_field", data: { ...(id === undefined ? {} : { id }), text: "Payload", listens: [{ ...greet, set }] } });
    const { state, dataAt } = watch(screenOf(column(greetButton(true), field("kept", { decoration: { hint_text: "New hint" } }), field("cleared", { text: "Reset" }), field(undefined, { decoration: { hint_text: "x" } }))));
    typed(state, at(1), "Typed 1");
    typed(state, at(2), "Typed 2");
    typed(state, at(3), "Typed 3");

    state.interact(at(0), TAP);

    expect(dataAt(at(1))).toMatchObject({ text: "Typed 1", decoration: { hint_text: "New hint" } });
    expect(dataAt(at(2))?.text).toBe("Reset");
    expect(dataAt(at(3))?.text).toBe("Payload");
    expect(state.values.snapshot()).toEqual({ kept: "Typed 1", cleared: "Reset" });
  });

  it("keeps the values of inputs with an id inside a listening block, found by id where they now sit", () => {
    const box = { type: "check_box", data: { id: "agree" } };
    const anonymousBox = { type: "check_box", data: {} };
    const label = { type: "text", data: { text: "Terms" } };
    const form = { type: "column", data: { id: "form", children: [box, anonymousBox], listens: [{ ...greet, set: { children: [label, anonymousBox, box] } }] } };
    const { state, dataAt } = watch(screenOf(column(greetButton(true), form)));
    state.interact([...at(1), { key: "children", index: 0 }], TAP);
    state.interact([...at(1), { key: "children", index: 1 }], TAP);

    state.interact(at(0), TAP);

    const child = (index: number) => dataAt([...at(1), { key: "children", index }]);
    expect(child(2)).toEqual({ id: "agree", is_checked: true });
    expect(child(1)).toEqual({});
    expect(state.values.snapshot()).toEqual({ agree: true });
  });

  it("keeps a check_box, bell_toggle and pin_input choice; drops it when the set names is_checked, is_on or value", () => {
    const listening = (type: string, id: string, set: unknown) => ({ type, data: { id, listens: [{ ...greet, set }] } });
    const { state } = watch(
      screenOf(
        column(
          greetButton(true),
          listening("check_box", "box_kept", { is_enabled: true }),
          listening("check_box", "box_set", { is_checked: false }),
          listening("bell_toggle", "bell_set", { is_on: false }),
          listening("pin_input", "pin_kept", { length: 4 }),
          listening("pin_input", "pin_set", { value: "" }),
        ),
      ),
    );
    state.interact(at(1), TAP);
    state.interact(at(2), TAP);
    state.interact(at(3), TAP);
    typed(state, at(4), "12");
    typed(state, at(5), "34");

    state.interact(at(0), TAP);

    expect(state.values.snapshot()).toEqual({ box_kept: true, box_set: false, bell_set: false, pin_kept: "12", pin_set: "" });
  });

  it("shows the payload's selection when a dropdown_menu's set removes the entry the user selected", () => {
    const entries = [
      { value: "es", label: "Spain" },
      { value: "fr", label: "France" },
    ];
    const menu = (id: string, set: unknown) => ({ type: "dropdown_menu", data: { id, entries, initial_selection: "es", listens: [{ ...greet, set }] } });
    const { state } = watch(screenOf(column(greetButton(true), menu("removed", { entries: [entries[0]] }), menu("still_there", { entries: [...entries, { value: "it", label: "Italy" }] }))));
    state.interact(at(1), { kind: "select", value: "fr" });
    state.interact(at(2), { kind: "select", value: "fr" });

    state.interact(at(0), TAP);

    expect(state.values.snapshot()).toEqual({ removed: "es", still_there: "fr" });
  });
});

describe("ActionScreenState: events the application posts", () => {
  it("are handled by the listening blocks, with the posted data as the event's data, and post no action of their own", () => {
    const { state, actions, fired, dataAt } = watch(screenOf(column(greeting({ ...greet, set: { text: { $format: "Hello, {event.name}." } }, request: true }))));

    state.post({ ...greet, data: { name: "Joni" } });

    expect(dataAt(at(0))?.text).toBe("Hello, Joni.");
    expect(actions).toEqual([{ fired: { event: { ...greet, event_data: { name: "Joni" } }, targetBlockId: "greeting" }, values: undefined }]);
    expect(fired).toEqual([]);
  });

  it("read an empty event without data", () => {
    const { state, failures, dataAt } = watch(screenOf(greeting({ ...greet, set: { text: { $value: "event.name" } } })));

    state.post(greet);

    expect(dataAt([])?.text).toBe("Hello.");
    expect(failures.map((failure) => failure.kind === "set_failed" && failure.error.code)).toEqual(["SET_PATH_NOT_FOUND"]);
  });
});

describe("ActionScreenState: replacing a block", () => {
  it("replaces the first block with that id, whole, dropping the state inside it and keeping the rest", () => {
    const box = (id: string) => ({ type: "check_box", data: { id } });
    const card = { type: "column", data: { id: "card", children: [box("inside")] } };
    const { state, dataAt } = watch(screenOf(column(box("outside"), card, { type: "text", data: { id: "card", text: "Second card" } })));
    state.interact(at(0), TAP);
    state.interact([...at(1), { key: "children", index: 0 }], TAP);
    const changed = vi.fn();
    state.subscribe(changed);

    const replaced = state.replaceBlock("card", { type: "column", data: { id: "card", children: [box("inside")] } });

    expect(replaced).toBe(true);
    expect(dataAt(at(0))).toEqual({ id: "outside", is_checked: true });
    expect(dataAt([...at(1), { key: "children", index: 0 }])).toEqual({ id: "inside" });
    expect(dataAt(at(2))?.text).toBe("Second card");
    expect(state.values.snapshot()).toEqual({ outside: true, inside: false });
    expect(changed).toHaveBeenCalledTimes(1);
    expect(state.revision).toBe(0);
  });

  it("replaces the root block too", () => {
    const { state } = watch(screenOf(greeting()));
    state.replaceBlock("greeting", { type: "text", data: { id: "greeting", text: "Hello, Joni." } });
    expect(state.block).toEqual({ type: "text", data: { id: "greeting", text: "Hello, Joni." } });
  });

  it("reports a block id that is not on the screen and changes nothing", () => {
    const { state, failures } = watch(screenOf(greeting()));
    const before = state.block;

    expect(state.replaceBlock("footer", { type: "text", data: {} })).toBe(false);
    expect(failures).toEqual([{ kind: "block_not_found", blockId: "footer" }]);
    expect(state.block).toBe(before);
  });

  it("lets the block that took the place listen again, as the backend sent it", () => {
    const { state, dataAt } = watch(screenOf(column(greetButton(true), greeting())));
    state.replaceBlock("greeting", greeting({ ...greet, set: { text: "Listening" } }));

    state.interact(at(0), TAP);

    expect(dataAt(at(1))?.text).toBe("Listening");
  });

  it("starts from the new document's own blocks when the screen is replaced", () => {
    const { state, dataAt } = watch(screenOf(column(greetButton(true), greeting({ ...greet, set: { text: "Set" } }))));
    state.interact(at(0), TAP);
    state.replace(screenOf(column(greetButton(true), greeting())));

    expect(dataAt(at(1))?.text).toBe("Hello.");
  });
});

describe("connectActionSession: listeners and replace", () => {
  const URL = "https://backend.example/actions";

  function connected(document: Screen) {
    const state = new ActionScreenState(document);
    const sender = new FakeSender();
    const blockFailures: BlockFailure[] = [];
    const connection = connectActionSession(state, {
      url: URL,
      sender,
      clock: new FakeClock(),
      onNavigate: () => undefined,
      onError: () => undefined,
      onFailure: () => undefined,
      onBlockFailure: (failure) => blockFailures.push(failure),
    });
    return { state, sender, blockFailures, connection };
  }

  it("posts the event's own action, then the listener's, one at a time, and applies a replace answer", async () => {
    const { state, sender, connection } = connected(screenOf(column(greetButton(), nameField, greeting({ ...greet, request: true })), "home"));

    state.interact(at(0), TAP);
    const own = await sender.nth(0);
    expect(sender.requests).toHaveLength(1);
    own.answer(ok({ fractal: "1.0", messages: [{ error: { code: "none", message: "" } }] }));
    const asked = await sender.nth(1);
    asked.answer(ok({ fractal: "1.0", messages: [{ replace: { block_id: "greeting", block: { type: "text", data: { id: "greeting", text: "Hello, Joni." } } } }] }));
    await connection.idle();

    expect(own.message).toEqual({
      fractal: "1.0",
      action: { name: "hello_greet", screen_id: "home", source_block_id: "greet_button", event_type: "on_tap", timestamp: "2026-11-17T03:45:00Z", values: { name: "Joni" } },
    });
    expect(asked.message).toEqual({
      fractal: "1.0",
      action: {
        name: "hello_greet",
        screen_id: "home",
        source_block_id: "greet_button",
        target_block_id: "greeting",
        event_type: "on_tap",
        timestamp: "2026-11-17T03:45:00Z",
        values: { name: "Joni" },
      },
    });
    expect(blockAt(state.block, at(2))).toEqual({ type: "text", data: { id: "greeting", text: "Hello, Joni." } });
  });

  it("reports a replace of a block that is not there and still applies the later messages", async () => {
    const { state, sender, blockFailures, connection } = connected(screenOf(column(greetButton(), greeting())));

    state.interact(at(0), TAP);
    (await sender.nth(0)).answer(
      ok({
        fractal: "1.0",
        messages: [
          { replace: { block_id: "footer", block: { type: "text", data: {} } } },
          { replace: { block_id: "greeting", block: { type: "text", data: { id: "greeting", text: "Updated" } } } },
        ],
      }),
    );
    await connection.idle();

    expect(blockFailures).toEqual([{ kind: "block_not_found", blockId: "footer" }]);
    expect(blockDataOf(blockAt(state.block, at(1)))?.text).toBe("Updated");
  });

  it("reports a set failure, and stops reporting once disconnected", () => {
    const { state, blockFailures, connection } = connected(screenOf(column(greetButton(true), greeting({ ...greet, set: { text: 7 } }))));

    state.interact(at(0), TAP);
    connection.disconnect();
    state.interact(at(0), TAP);

    expect(blockFailures.map((failure) => failure.kind)).toEqual(["set_failed"]);
  });

  it("posts the requests of an event the application posts, with its data as context and no source", async () => {
    const { state, sender } = connected(screenOf(greeting({ ...greet, request: true })));

    state.post({ ...greet, data: { name: "Joni" } });
    const asked = await sender.nth(0);

    expect((asked.message as { action: Record<string, unknown> }).action).toEqual({
      name: "hello_greet",
      target_block_id: "greeting",
      event_type: "on_tap",
      timestamp: "2026-11-17T03:45:00Z",
      context: { name: "Joni" },
    });
  });
});

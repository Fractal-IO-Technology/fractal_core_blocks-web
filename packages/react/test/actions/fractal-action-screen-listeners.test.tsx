import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { defaultEventBus, EventBus } from "@fractalio/renderer-core";
import type { BlockFailure, BusEvent, ScreenDocument } from "@fractalio/renderer-core";
import { FractalActionScreen } from "../../src/index.ts";
import type { FractalActionScreenProps } from "../../src/index.ts";
import { FakeSender, fixedClock, respond } from "./fakes.ts";

const greet = { event_id: "hello_greet", event_type: "on_tap" } as const;
const column = (...children: unknown[]) => ({ type: "column", data: { children } });
const doc = (data: unknown, screenId = "home"): ScreenDocument => ({ fractal: "1.0", screen_id: screenId, data }) as ScreenDocument;
const greetButton = (local?: true) => ({ type: "text_button", data: { id: "greet_button", text: "Greet", events: [{ ...greet, ...(local ? { local } : {}) }] } });
const nameField = { type: "text_field", data: { id: "name", decoration: { label_text: "Name" } } };
const greeting = (...listens: unknown[]) => ({ type: "text", data: { id: "greeting", text: "Hello.", listens } });

function setup(document: ScreenDocument, overrides: Partial<FractalActionScreenProps> = {}) {
  const sender = new FakeSender();
  const blockFailures: BlockFailure[] = [];
  const props: FractalActionScreenProps = {
    document,
    actions: { url: "https://backend.example/actions", sender, clock: fixedClock },
    onNavigate: () => undefined,
    onError: () => undefined,
    onFailure: () => undefined,
    onBlockFailure: (failure) => blockFailures.push(failure),
    events: new EventBus(),
    ...overrides,
  };
  const view = render(<FractalActionScreen {...props} />);
  return { sender, blockFailures, props, view };
}

/** Lets the session's promises settle. */
const settle = () => act(async () => {});
const typeName = (text: string) => fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: text } });

describe("FractalActionScreen: listening blocks", () => {
  it("redraws a listening block on a local event with what the user typed, and posts nothing", async () => {
    const { sender } = setup(doc(column(greetButton(true), nameField, greeting({ ...greet, set: { text: { $format: "Hello, {values.name}." } } }))));

    typeName("Joni");
    fireEvent.click(screen.getByText("Greet"));
    await settle();

    expect(screen.getByText("Hello, Joni.")).toBeTruthy();
    expect(sender.sent).toHaveLength(0);
  });

  it("posts the listener's request after the event's own, and redraws only that block from a replace answer", async () => {
    const { sender } = setup(doc(column(greetButton(), nameField, greeting({ ...greet, request: true }))));
    typeName("Joni");

    fireEvent.click(screen.getByText("Greet"));
    await settle();
    await act(async () => sender.sent[0]?.answer(respond({ error: { code: "none", message: "" } })));
    await settle();
    await act(async () => sender.sent[1]?.answer(respond({ replace: { block_id: "greeting", block: { type: "text", data: { id: "greeting", text: "Hello, Joni." } } } })));
    await settle();

    expect(sender.sent.map((sent) => [sent.action.source_block_id, sent.action.target_block_id])).toStrictEqual([
      ["greet_button", undefined],
      ["greet_button", "greeting"],
    ]);
    expect(screen.getByText("Hello, Joni.")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement).value).toBe("Joni");
  });

  it("reports a set that fails and a replace of a block that is not there, drawing the block as it was", async () => {
    const { sender, blockFailures } = setup(doc(column(greetButton(), greeting({ ...greet, set: { text: { $value: "values.missing" } } }))));

    fireEvent.click(screen.getByText("Greet"));
    await settle();
    await act(async () => sender.sent[0]?.answer(respond({ replace: { block_id: "footer", block: { type: "text", data: { text: "x" } } } })));
    await settle();

    expect(blockFailures.map((failure) => (failure.kind === "set_failed" ? failure.error.code : failure.kind))).toStrictEqual(["SET_PATH_NOT_FOUND", "block_not_found"]);
    expect(screen.getByText("Hello.")).toBeTruthy();
  });
});

describe("FractalActionScreen: the application's events", () => {
  it("takes the events the application posts on its bus, to it by screen_id or to every screen", () => {
    const events = new EventBus();
    setup(doc(greeting({ ...greet, set: { text: { $format: "Hello, {event.name}." } } })), { events });

    act(() => events.post({ ...greet, data: { name: "elsewhere" } }, { screenId: "cart" }));
    expect(screen.getByText("Hello.")).toBeTruthy();
    act(() => events.post({ ...greet, data: { name: "Joni" } }, { screenId: "home" }));
    expect(screen.getByText("Hello, Joni.")).toBeTruthy();
    act(() => events.post({ ...greet, data: { name: "everyone" } }));
    expect(screen.getByText("Hello, everyone.")).toBeTruthy();
  });

  it("lets the application observe the events its blocks fire, local ones included", () => {
    const events = new EventBus();
    const seen: BusEvent[] = [];
    events.observe((event) => seen.push(event));
    setup(doc(greetButton(true)), { events });

    fireEvent.click(screen.getByText("Greet"));

    expect(seen).toStrictEqual([{ origin: "block", event: { ...greet, local: true }, screenId: "home", sourceBlockId: "greet_button" }]);
  });

  it("posts the requests of the application's events, and leaves the bus when it unmounts", async () => {
    const events = new EventBus();
    const { sender, view } = setup(doc(greeting({ ...greet, request: true })), { events });

    act(() => events.post({ ...greet, data: { name: "Joni" } }));
    await settle();
    view.unmount();
    events.post(greet);
    await settle();

    expect(sender.sent.map((sent) => sent.action)).toStrictEqual([
      { name: "hello_greet", screen_id: "home", target_block_id: "greeting", event_type: "on_tap", timestamp: "2026-11-17T03:45:00Z", context: { name: "Joni" } },
    ]);
  });

  it("is on the shared defaultEventBus when no bus is given", () => {
    const { props } = setup(doc(greeting({ ...greet, set: { text: "From the default bus" } })));
    render(<FractalActionScreen {...props} events={undefined} document={doc(greeting({ ...greet, set: { text: "From the default bus" } }), "other")} />);

    act(() => defaultEventBus.post(greet, { screenId: "other" }));

    expect(screen.getAllByText("From the default bus")).toHaveLength(1);
    expect(screen.getByText("Hello.")).toBeTruthy();
  });
});

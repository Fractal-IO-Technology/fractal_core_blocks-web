import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActionFailure, FiredEvent, ScreenDocument } from "@fractalio/renderer-core";
import { FractalActionScreen } from "../../src/index.ts";
import type { FractalActionScreenProps } from "../../src/index.ts";
import { FakeSender, fixedClock, respond } from "./fakes.ts";

const URL = "https://backend.example/actions";
const tapEvent = (id: string) => ({ event_id: id, event_type: "on_tap" });
const button = (id: string, text: string, events: unknown[] = [tapEvent(`${id}_tapped`)], extra: Record<string, unknown> = {}) => ({
  type: "text_button",
  data: { id, text, events, ...extra },
});
const column = (...children: unknown[]) => ({ type: "column", data: { children } });
const doc = (data: unknown, screenId = "booking"): ScreenDocument => ({ fractal: "1.0", screen_id: screenId, data }) as ScreenDocument;
const onChange = (id: string) => ({ event_id: id, event_type: "on_change" });
const onComplete = (id: string) => ({ event_id: id, event_type: "on_complete" });

function setup(document: ScreenDocument, overrides: Partial<FractalActionScreenProps> = {}) {
  const sender = new FakeSender();
  const onNavigate = vi.fn();
  const onError = vi.fn();
  const failures: ActionFailure[] = [];
  const events: FiredEvent[] = [];
  const props: FractalActionScreenProps = {
    document,
    actions: { url: URL, headers: () => ({ Authorization: "Bearer t" }), sender, clock: fixedClock },
    onNavigate,
    onError,
    onFailure: (failure) => failures.push(failure),
    onEvent: (fired) => events.push(fired),
    ...overrides,
  };
  const view = render(<FractalActionScreen {...props} />);
  return { sender, onNavigate, onError, failures, events, props, view };
}

/** Lets the session's promises settle. */
const settle = () => act(async () => {});

afterEach(() => {
  vi.useRealTimers();
});

describe("FractalActionScreen: what it draws", () => {
  it("draws the document's root block", () => {
    setup(doc(column(button("confirm", "Confirm"))));
    expect(screen.getByText("Confirm")).toBeTruthy();
  });
});

describe("FractalActionScreen: gestures", () => {
  it("posts the action of a tap with the screen id, the block id, the values and the application's headers", async () => {
    const { sender, events } = setup(doc(column({ type: "check_box", data: { id: "agree" } }, button("confirm", "Confirm"))));

    fireEvent.click(screen.getByText("Confirm"));
    await settle();

    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0]?.request.url).toBe(URL);
    expect(sender.sent[0]?.request.headers).toStrictEqual({ Authorization: "Bearer t", "Content-Type": "application/json" });
    expect(sender.sent[0]?.action).toStrictEqual({
      name: "confirm_tapped",
      screen_id: "booking",
      source_block_id: "confirm",
      event_type: "on_tap",
      timestamp: "2026-11-17T03:45:00Z",
      values: { agree: false },
    });
    expect(events).toStrictEqual([{ event: tapEvent("confirm_tapped"), sourceBlockId: "confirm" }]);
  });

  it("posts nothing for a disabled block, or one that declares no tap", async () => {
    const { sender } = setup(doc(column(button("off", "Off", undefined, { is_enabled: false }), { type: "text", data: { text: "Plain" } })));

    fireEvent.click(screen.getByText("Off"));
    fireEvent.click(screen.getByText("Plain"));
    await settle();

    expect(sender.sent).toHaveLength(0);
  });

  it("posts the innermost tapped block's event only", async () => {
    const card = { type: "card", data: { id: "card", events: [tapEvent("card_tapped")], child: button("inner", "Inner") } };
    const { sender } = setup(doc(card));

    fireEvent.click(screen.getByText("Inner"));
    await settle();

    expect(sender.names()).toStrictEqual(["inner_tapped"]);
  });

  it("posts a double tap, and holds a tap until a double tap can no longer come", async () => {
    vi.useFakeTimers();
    const both = button("photo", "Photo", [tapEvent("opened"), { event_id: "liked", event_type: "on_double_tap" }]);
    const { sender } = setup(doc(both));
    const target = screen.getByText("Photo");

    fireEvent.click(target);
    fireEvent.click(target);
    fireEvent.doubleClick(target);
    await act(async () => vi.advanceTimersByTime(400));
    expect(sender.names()).toStrictEqual(["liked"]);

    sender.sent[0]?.answer(respond());
    fireEvent.click(target);
    await act(async () => vi.advanceTimersByTime(299));
    expect(sender.names()).toStrictEqual(["liked"]);
    await act(async () => vi.advanceTimersByTime(1));
    expect(sender.names()).toStrictEqual(["liked", "opened"]);
  });

  it("posts a long press after 500 ms, and not the tap its release makes", async () => {
    vi.useFakeTimers();
    const pressable = button("row", "Row", [tapEvent("opened"), { event_id: "menu", event_type: "on_large_tap" }]);
    const { sender } = setup(doc(pressable));
    const target = screen.getByText("Row");

    fireEvent.pointerDown(target, { button: 0 });
    await act(async () => vi.advanceTimersByTime(500));
    fireEvent.pointerUp(target);
    fireEvent.click(target);
    await act(async () => vi.advanceTimersByTime(10));
    expect(sender.names()).toStrictEqual(["menu"]);

    fireEvent.pointerDown(target, { button: 0 });
    await act(async () => vi.advanceTimersByTime(200));
    fireEvent.pointerUp(target);
    fireEvent.click(target);
    await act(async () => vi.advanceTimersByTime(600));
    sender.sent[0]?.answer(respond());
    await act(async () => vi.advanceTimersByTime(1));
    expect(sender.names()).toStrictEqual(["menu", "opened"]);
  });
});

describe("FractalActionScreen: inputs", () => {
  it("toggles a check_box and a bell_toggle, posting their on_change with the new value", async () => {
    const box = { type: "check_box", data: { id: "agree", title: "Agree", events: [onChange("agree_changed")] } };
    const bell = { type: "bell_toggle", data: { id: "alerts", label: "Alerts" } };
    const { sender } = setup(doc(column(box, bell)));

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("switch"));
    await settle();

    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0]?.action).toMatchObject({ name: "agree_changed", event_type: "on_change", source_block_id: "agree", values: { agree: true, alerts: false } });
  });

  it("does not toggle a disabled check_box", () => {
    setup(doc({ type: "check_box", data: { id: "agree", is_enabled: false, is_checked: false } }));
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe("false");
  });

  it("takes typing into a text_field, draws it, and posts its submit with the typed text", async () => {
    const field = { type: "text_field", data: { id: "name", decoration: { label_text: "Name" }, events: [onComplete("name_done")] } };
    const { sender, view } = setup(doc(field));
    const input = screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement;

    fireEvent.change(input, { target: { value: "Alex" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await settle();

    expect(input.value).toBe("Alex");
    expect(view.container.textContent).toContain("Alex");
    expect(sender.sent[0]?.action).toMatchObject({ name: "name_done", event_type: "on_complete", values: { name: "Alex" } });
  });

  it("takes typing into a search bar: on_change per edit, on_complete on Enter", async () => {
    const search = { type: "search", data: { id: "find", placeholder: "Search", is_editable: true, events: [onChange("typed"), onComplete("searched")] } };
    const { sender } = setup(doc(search));
    const input = screen.getByRole("textbox", { name: "Search" }) as HTMLInputElement;

    fireEvent.change(input, { target: { value: "shoes" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await settle();
    sender.sent[0]?.answer(respond());
    await settle();

    expect(input.value).toBe("shoes");
    expect(sender.sent.map((sent) => [sent.action.name, sent.action.values])).toStrictEqual([
      ["typed", { find: "shoes" }],
      ["searched", { find: "shoes" }],
    ]);
  });

  it("takes typing into a pin_input, keeping digits, and posts on_complete when it is full", async () => {
    const pin = { type: "pin_input", data: { id: "code", length: 4, events: [onComplete("code_entered")] } };
    const { sender, view } = setup(doc(pin));
    const input = screen.getByRole("textbox", { name: "PIN code" }) as HTMLInputElement;

    expect(input.readOnly).toBe(false);
    fireEvent.change(input, { target: { value: "12a3" } });
    fireEvent.change(input, { target: { value: "1234" } });
    await settle();

    expect(input.value).toBe("1234");
    expect(view.container.textContent).toContain("1");
    expect(sender.sent.map((sent) => [sent.action.name, sent.action.values])).toStrictEqual([["code_entered", { code: "1234" }]]);
  });

  it("opens a dropdown_menu on a tap and posts the entry the user selects", async () => {
    const menu = {
      type: "dropdown_menu",
      data: {
        id: "country",
        label: "Country",
        entries: [
          { value: "ar", label: "Argentina" },
          { value: "cl", label: "Chile", is_enabled: false },
          { value: "uy", label: "Uruguay" },
        ],
        events: [onChange("country_changed")],
      },
    };
    const { sender, view } = setup(doc(menu));
    const frame = view.container.querySelector('[aria-haspopup="listbox"]') as HTMLElement;

    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(frame);
    expect(frame.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("option", { name: "Chile" }));
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "Uruguay" }));
    await settle();

    expect(screen.queryByRole("listbox")).toBeNull();
    expect(view.container.textContent).toContain("Uruguay");
    expect(sender.sent.map((sent) => [sent.action.name, sent.action.values])).toStrictEqual([["country_changed", { country: "uy" }]]);
  });

  it("closes an open dropdown_menu on Escape and on a press outside it", () => {
    const menu = { type: "dropdown_menu", data: { entries: [{ value: "ar", label: "Argentina" }] } };
    const { view } = setup(doc(menu));
    const frame = view.container.querySelector('[aria-haspopup="listbox"]') as HTMLElement;

    fireEvent.click(frame);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(frame);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("FractalActionScreen: answers and documents", () => {
  it("shows the screen a response brings, starting from its own state", async () => {
    const first = doc(column({ type: "check_box", data: { id: "agree" } }, button("confirm", "Confirm")));
    const { sender } = setup(first);

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByText("Confirm"));
    await settle();
    await act(async () => sender.sent[0]?.answer(respond({ screen: doc(column({ type: "check_box", data: { id: "agree" } }, button("next", "Next")), "done") })));
    await settle();

    expect(screen.getByText("Next")).toBeTruthy();
    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByText("Next"));
    await settle();
    expect(sender.sent[1]?.action).toMatchObject({ name: "next_tapped", screen_id: "done", values: { agree: false } });
  });

  it("shows a new document the application passes, dropping the block state", () => {
    const { props, view } = setup(doc({ type: "check_box", data: { id: "agree" } }));
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe("true");

    view.rerender(<FractalActionScreen {...props} document={doc({ type: "check_box", data: { id: "agree" } })} />);
    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe("true");

    view.rerender(<FractalActionScreen {...props} document={doc({ type: "check_box", data: { id: "other" } }, "other")} />);
    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe("false");
  });

  it("hands navigate and error to the application and reports a failure", async () => {
    const { sender, onNavigate, onError, failures } = setup(doc(button("confirm", "Confirm")));

    fireEvent.click(screen.getByText("Confirm"));
    await settle();
    await act(async () => sender.sent[0]?.answer(respond({ error: { code: "sold_out", message: "Sold out" } }, { navigate: { screen_id: "home" } })));
    fireEvent.click(screen.getByText("Confirm"));
    await settle();
    await act(async () => sender.sent[1]?.answer({ status: 302, body: "" }));
    await settle();

    expect(onError).toHaveBeenCalledWith("sold_out", "Sold out");
    expect(onNavigate).toHaveBeenCalledWith("home");
    expect(failures).toStrictEqual([{ kind: "unexpected_status", status: 302 }]);
    expect(screen.getByText("Confirm")).toBeTruthy();
  });

  it("sends one action at a time", async () => {
    const { sender } = setup(doc(button("confirm", "Confirm")));

    fireEvent.click(screen.getByText("Confirm"));
    fireEvent.click(screen.getByText("Confirm"));
    await settle();
    expect(sender.sent).toHaveLength(1);
    await act(async () => sender.sent[0]?.answer(respond()));
    await settle();
    expect(sender.sent).toHaveLength(2);
  });

  it("drops its actions on unmount and ignores the answer in flight", async () => {
    const { sender, onNavigate, view } = setup(doc(button("confirm", "Confirm")));

    fireEvent.click(screen.getByText("Confirm"));
    fireEvent.click(screen.getByText("Confirm"));
    await settle();
    view.unmount();
    await act(async () => sender.sent[0]?.answer(respond({ navigate: { screen_id: "home" } })));
    await settle();

    expect(sender.sent).toHaveLength(1);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("posts each event once under StrictMode", async () => {
    const sender = new FakeSender();
    render(
      <StrictMode>
        <FractalActionScreen document={doc(button("confirm", "Confirm"))} actions={{ url: URL, sender, clock: fixedClock }} onNavigate={vi.fn()} onError={vi.fn()} onFailure={vi.fn()} />
      </StrictMode>,
    );

    fireEvent.click(screen.getByText("Confirm"));
    await settle();

    expect(sender.names()).toStrictEqual(["confirm_tapped"]);
  });
});

describe("FractalActionScreen: avatars", () => {
  const avatar = (id: string, events: unknown[] = [tapEvent(`${id}_tapped`)], extra: Record<string, unknown> = {}) => ({
    type: "avatar",
    data: { id, initials: id.toUpperCase(), semantic_label: id, events, ...extra },
  });
  const group = (data: Record<string, unknown>) => ({ type: "avatar_group", data });

  /** Taps `target`, lets the session send its action and answers it, so the next tap is sent too. */
  async function tap(sender: FakeSender, target: Element): Promise<void> {
    fireEvent.click(target);
    await settle();
    sender.sent.at(-1)?.answer(respond());
    await settle();
  }

  it("posts an avatar's on_tap, and nothing for its double tap or long press", async () => {
    vi.useFakeTimers();
    const events = [tapEvent("opened"), { event_id: "liked", event_type: "on_double_tap" }, { event_id: "held", event_type: "on_large_tap" }];
    const { sender } = setup(doc(column(avatar("olivia", events))));
    const target = screen.getByRole("button", { name: "olivia" });

    await tap(sender, target);
    fireEvent.doubleClick(target);
    fireEvent.pointerDown(target, { button: 0 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    await settle();

    expect(sender.names()).toStrictEqual(["opened"]);
  });

  it("posts nothing for an avatar that declares no tap", async () => {
    const { sender } = setup(doc(column(avatar("olivia", []))));

    fireEvent.click(screen.getByRole("img", { name: "olivia" }));
    await settle();

    expect(sender.sent).toHaveLength(0);
  });

  it("posts a child's on_tap only, and the group's for a child without one, the +N avatar and a gap", async () => {
    const tapped = group({ events: [tapEvent("group_tapped")], total_count: 4, children: [avatar("a"), avatar("b", [])] });
    const { sender, view } = setup(doc(tapped));

    await tap(sender, screen.getByRole("button", { name: "a" }));
    await tap(sender, screen.getByRole("img", { name: "b" }));
    await tap(sender, screen.getByText("+2"));
    await tap(sender, view.container.firstElementChild ?? view.container);

    expect(sender.names()).toStrictEqual(["a_tapped", "group_tapped", "group_tapped", "group_tapped"]);
  });

  it("posts nothing for a tap on a group that declares no tap and a child that declares none", async () => {
    const { sender } = setup(doc(group({ children: [avatar("a", [])] })));

    fireEvent.click(screen.getByRole("img", { name: "a" }));
    await settle();

    expect(sender.sent).toHaveLength(0);
  });
});

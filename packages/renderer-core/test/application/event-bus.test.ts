import type { Screen } from "@fractalio/spec";
import { describe, expect, it } from "vitest";
import { ActionScreenState, blockAt, blockDataOf, connectEventBus, defaultEventBus, EventBus } from "../../src/application/index.ts";
import type { BusEvent, EventBusScreen } from "../../src/application/index.ts";
import type { ApplicationEvent } from "../../src/domain/events.ts";

const screenOf = (data: unknown, screenId?: string): Screen => ({ fractal: "1.0", ...(screenId === undefined ? {} : { screen_id: screenId }), data }) as Screen;
const greet = { event_id: "hello_greet", event_type: "on_tap" } as const;

/** A screen that records what the bus posts to it. */
function recordingScreen(screenId?: string): EventBusScreen & { readonly received: ApplicationEvent[] } {
  const received: ApplicationEvent[] = [];
  return { screenId, received, post: (event) => received.push(event) };
}

/** A listening screen: its root text shows the `name` of the last greeting it heard. */
function listeningState(screenId?: string): ActionScreenState {
  return new ActionScreenState(screenOf({ type: "text", data: { id: "greeting", text: "Hello.", listens: [{ ...greet, set: { text: { $value: "event.name" } } }] } }, screenId));
}
const shownText = (state: ActionScreenState) => blockDataOf(blockAt(state.block, []))?.text;

describe("EventBus: the application posts events", () => {
  it("posts to every screen on display, or to the one whose screen_id it names", () => {
    const bus = new EventBus();
    const home = recordingScreen("home");
    const cart = recordingScreen("cart");
    const anonymous = recordingScreen();
    for (const screen of [home, cart, anonymous]) bus.attach(screen);

    bus.post({ ...greet, data: { name: "all" } });
    bus.post({ ...greet, data: { name: "cart only" } }, { screenId: "cart" });

    expect(home.received).toEqual([{ ...greet, data: { name: "all" } }]);
    expect(anonymous.received).toEqual([{ ...greet, data: { name: "all" } }]);
    expect(cart.received).toEqual([
      { ...greet, data: { name: "all" } },
      { ...greet, data: { name: "cart only" } },
    ]);
  });

  it("stops posting to a screen once detached", () => {
    const bus = new EventBus();
    const screen = recordingScreen();
    const attachment = bus.attach(screen);

    attachment.detach();
    bus.post(greet);

    expect(screen.received).toEqual([]);
  });

  it("reaches the listening blocks of an ActionScreenState through connectEventBus", () => {
    const bus = new EventBus();
    const home = listeningState("home");
    const cart = listeningState("cart");
    connectEventBus(home, bus);
    const disconnect = connectEventBus(cart, bus);

    bus.post({ ...greet, data: { name: "Joni" } }, { screenId: "home" });
    disconnect();
    bus.post({ ...greet, data: { name: "Sam" } });

    expect(shownText(home)).toBe("Sam");
    expect(shownText(cart)).toBe("Hello.");
  });

  it("reads a screen's screen_id when it posts, so a screen a response replaced is found by its new one", () => {
    const bus = new EventBus();
    const state = listeningState("home");
    connectEventBus(state, bus);
    state.replace(screenOf({ type: "text", data: { text: "Hi", listens: [{ ...greet, set: { text: { $value: "event.name" } } }] } }, "next"));

    bus.post({ ...greet, data: { name: "Joni" } }, { screenId: "next" });

    expect(shownText(state)).toBe("Joni");
  });
});

describe("EventBus: the application observes events", () => {
  const button = (local?: true) => ({ type: "text_button", data: { id: "greet_button", events: [{ ...greet, ...(local ? { local } : {}), event_data: { name: "Joni" } }] } });

  it("sees every event a block of a connected screen fires, local or not, with its screen and block", () => {
    const bus = new EventBus();
    const seen: BusEvent[] = [];
    bus.observe((event) => seen.push(event));
    const home = new ActionScreenState(screenOf(button(true), "home"));
    const anonymous = new ActionScreenState(screenOf(button()));
    connectEventBus(home, bus);
    connectEventBus(anonymous, bus);

    home.interact([], { kind: "gesture", gesture: "on_tap" });
    anonymous.interact([], { kind: "gesture", gesture: "on_tap" });

    expect(seen).toEqual([
      { origin: "block", event: { ...greet, local: true, event_data: { name: "Joni" } }, screenId: "home", sourceBlockId: "greet_button" },
      { origin: "block", event: { ...greet, event_data: { name: "Joni" } }, sourceBlockId: "greet_button" },
    ]);
  });

  it("sees an event the application posts once, whatever the screens", () => {
    const bus = new EventBus();
    const seen: BusEvent[] = [];
    bus.observe((event) => seen.push(event));
    bus.attach(recordingScreen("a"));
    bus.attach(recordingScreen("b"));

    bus.post({ ...greet, data: { name: "Joni" } });
    bus.post(greet, { screenId: "a" });

    expect(seen).toEqual([
      { origin: "application", event: { ...greet, event_data: { name: "Joni" } } },
      { origin: "application", event: greet, screenId: "a" },
    ]);
  });

  it("posts to the screens before it tells observers, and stops telling one that unsubscribed", () => {
    const bus = new EventBus();
    const order: string[] = [];
    bus.attach({ screenId: undefined, post: () => order.push("screen") });
    const stop = bus.observe(() => order.push("observer"));

    bus.post(greet);
    stop();
    bus.post(greet);

    expect(order).toEqual(["screen", "observer", "screen"]);
  });

  it("stops publishing a screen's events once disconnected", () => {
    const bus = new EventBus();
    const seen: BusEvent[] = [];
    bus.observe((event) => seen.push(event));
    const state = new ActionScreenState(screenOf(button()));
    connectEventBus(state, bus)();

    state.interact([], { kind: "gesture", gesture: "on_tap" });

    expect(seen).toEqual([]);
  });

  it("has a shared default, as the iOS renderer's FIOCoreEventBlockManagement.shared", () => {
    expect(defaultEventBus).toBeInstanceOf(EventBus);
  });
});

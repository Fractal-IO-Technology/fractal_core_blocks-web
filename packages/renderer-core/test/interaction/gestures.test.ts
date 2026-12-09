import { describe, expect, it } from "vitest";
import { firstEvent, gestureEvents } from "../../src/domain/interaction/index.ts";

const context = { flight: "UA-402", seats: [1, 2], nested: { a: true } };

describe("firstEvent", () => {
  it("returns the first declared event of a type, as declared", () => {
    const data = {
      events: [
        { event_id: "changed", event_type: "on_change" },
        { event_id: "confirm", event_type: "on_tap", event_data: context },
        { event_id: "second", event_type: "on_tap", event_data: { other: 1 } },
      ],
    };
    const event = firstEvent(data, "on_tap");
    expect(event).toStrictEqual({ event_id: "confirm", event_type: "on_tap", event_data: context });
    expect(event?.event_data).toBe(context);
  });

  it("leaves event_data out when the event has none", () => {
    expect(firstEvent({ events: [{ event_id: "go", event_type: "on_tap" }] }, "on_tap")).toStrictEqual({ event_id: "go", event_type: "on_tap" });
  });

  it("marks an event declared local, and only one declared local: true", () => {
    const declared = (local: unknown) => firstEvent({ events: [{ event_id: "greet", event_type: "on_tap", local }] }, "on_tap");

    expect(declared(true)).toStrictEqual({ event_id: "greet", event_type: "on_tap", local: true });
    for (const local of [false, "true", undefined]) expect(declared(local)).toStrictEqual({ event_id: "greet", event_type: "on_tap" });
  });

  it("skips entries without an event_id and malformed entries", () => {
    const data = { events: ["on_tap", null, 3, { event_type: "on_tap" }, { event_id: "", event_type: "on_tap" }, { event_id: 7, event_type: "on_tap" }, { event_id: "ok", event_type: "on_tap" }] };
    expect(firstEvent(data, "on_tap")?.event_id).toBe("ok");
  });

  it("drops an event_data that is not an object", () => {
    for (const event_data of ["text", 3, [1], null]) {
      expect(firstEvent({ events: [{ event_id: "go", event_type: "on_tap", event_data }] }, "on_tap")).toStrictEqual({ event_id: "go", event_type: "on_tap" });
    }
  });

  it("finds nothing without events or with events that is not a list", () => {
    expect(firstEvent({}, "on_tap")).toBeUndefined();
    expect(firstEvent({ events: { event_id: "go", event_type: "on_tap" } }, "on_tap")).toBeUndefined();
    expect(firstEvent({ events: "on_tap" }, "on_tap")).toBeUndefined();
  });
});

describe("gestureEvents", () => {
  const data = {
    events: [
      { event_id: "open", event_type: "on_tap", event_data: context },
      { event_id: "menu", event_type: "on_large_tap" },
      { event_id: "like", event_type: "on_double_tap", event_data: { post: 9 } },
      { event_id: "open_again", event_type: "on_tap" },
    ],
  };

  it.each([
    ["on_tap", "open"],
    ["on_large_tap", "menu"],
    ["on_double_tap", "like"],
  ] as const)("a %s posts the first declared event of that type", (gesture, id) => {
    const events = gestureEvents(data, gesture);
    expect(events.map((event) => event.event_id)).toEqual([id]);
    expect(events[0]?.event_type).toBe(gesture);
  });

  it("keeps event_data unchanged", () => {
    expect(gestureEvents(data, "on_tap")[0]?.event_data).toBe(context);
  });

  it("posts nothing for a gesture the block does not declare", () => {
    expect(gestureEvents({ events: [{ event_id: "open", event_type: "on_tap" }] }, "on_double_tap")).toEqual([]);
    expect(gestureEvents({}, "on_tap")).toEqual([]);
  });

  it("posts nothing from a disabled block (is_enabled false)", () => {
    expect(gestureEvents({ ...data, is_enabled: false }, "on_tap")).toEqual([]);
  });

  it("posts nothing from a block disabled in its config (config.is_enabled false)", () => {
    expect(gestureEvents({ ...data, config: { is_enabled: false } }, "on_tap")).toEqual([]);
  });

  it("treats any is_enabled other than false as enabled", () => {
    expect(gestureEvents({ ...data, is_enabled: true }, "on_tap")).toHaveLength(1);
    expect(gestureEvents({ ...data, is_enabled: "false" }, "on_tap")).toHaveLength(1);
  });
});

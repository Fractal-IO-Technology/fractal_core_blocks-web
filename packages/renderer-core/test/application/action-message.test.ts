import { actionMessageSchema } from "@fractalio/spec";
import cases from "@fractalio/spec/conformance/1.0/action-cases.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { buildActionMessage } from "../../src/application/index.ts";
import type { BlockEvent, EventType, FiredEvent } from "../../src/domain/events.ts";
import { tap } from "./fakes.ts";

const firedAt = new Date("2026-11-17T03:45:00Z");

describe("buildActionMessage", () => {
  it("builds the whole message from the event, the screen, the values and the time", () => {
    const message = buildActionMessage({
      fired: tap("confirm_booking", "confirm_button", { flight: "UA-402" }),
      screenId: "booking",
      values: { passenger_name: "Alex Rosario", newsletter: null },
      firedAt,
    });

    expect(message).toEqual({
      fractal: "1.0",
      action: {
        name: "confirm_booking",
        screen_id: "booking",
        source_block_id: "confirm_button",
        event_type: "on_tap",
        timestamp: "2026-11-17T03:45:00Z",
        context: { flight: "UA-402" },
        values: { passenger_name: "Alex Rosario", newsletter: null },
      },
    });
    expect(actionMessageSchema.safeParse(message).success).toBe(true);
  });

  it("leaves out every optional member that is absent, never sending it empty or null", () => {
    const message = buildActionMessage({ fired: tap("confirm_booking"), screenId: undefined, values: undefined, firedAt });

    expect(message).toEqual({ fractal: "1.0", action: { name: "confirm_booking", event_type: "on_tap", timestamp: "2026-11-17T03:45:00Z" } });
    expect(Object.keys(message.action)).toEqual(["name", "event_type", "timestamp"]);
    expect(actionMessageSchema.safeParse(message).success).toBe(true);
  });

  it("carries the event_data as context unchanged, never merged with the input values", () => {
    const eventData = { flight: "UA-402", seats: [1, 2], meta: { gate: "B4" } };
    const message = buildActionMessage({ fired: tap("pick", "seat_map", eventData), screenId: "s", values: { seat: "12A" }, firedAt });

    expect(message.action.context).toEqual({ flight: "UA-402", seats: [1, 2], meta: { gate: "B4" } });
    expect(message.action.values).toEqual({ seat: "12A" });
  });

  it("writes the time in UTC ending in Z, with milliseconds only when there are some", () => {
    const at = (date: Date) => buildActionMessage({ fired: tap("a"), screenId: undefined, values: undefined, firedAt: date }).action.timestamp;

    expect(at(new Date("2026-11-17T05:45:00.123+02:00"))).toBe("2026-11-17T03:45:00.123Z");
    expect(at(new Date("2026-11-17T03:45:00.100Z"))).toBe("2026-11-17T03:45:00.100Z");
    expect(at(new Date("2026-11-17T03:45:00.000Z"))).toBe("2026-11-17T03:45:00Z");
  });

  it("copies the event type of every gesture and edit", () => {
    const types: EventType[] = ["on_tap", "on_large_tap", "on_double_tap", "on_change", "on_complete"];
    for (const event_type of types) {
      const message = buildActionMessage({ fired: { event: { event_id: "e", event_type } }, screenId: undefined, values: undefined, firedAt });
      expect(message.action.event_type).toBe(event_type);
      expect(actionMessageSchema.safeParse(message).success).toBe(true);
    }
  });
});

describe("action-cases.json conformance (@fractalio/spec 1.0)", () => {
  interface CaseAction {
    name: string;
    event_type: EventType;
    timestamp: string;
    screen_id?: string;
    source_block_id?: string;
    context?: BlockEvent["event_data"];
    values?: Readonly<Record<string, string | boolean | null>>;
    target_block_id?: string;
  }
  const valid = cases.filter((c) => c.expect === "valid");
  /**
   * Valid cases the builder does not rebuild yet: `target_block_id` is what a listening block's
   * `request` sends (spec 2.4.0), and this package has no listeners. Remove an id when it passes.
   */
  const PENDING_LISTENERS: readonly string[] = ["A.target-block-id", "A.target-block-id-without-source"];
  const supported = valid.filter((c) => !PENDING_LISTENERS.includes(c.id));
  const pending = valid.filter((c) => PENDING_LISTENERS.includes(c.id));

  /** The action message the builder makes from the fired event a case's action describes. */
  function rebuild(expected: unknown) {
    const action = (expected as { action: CaseAction }).action;
    const event: BlockEvent = { event_id: action.name, event_type: action.event_type, ...(action.context === undefined ? {} : { event_data: action.context }) };
    const fired: FiredEvent = action.source_block_id === undefined ? { event } : { event, sourceBlockId: action.source_block_id };
    return buildActionMessage({ fired, screenId: action.screen_id, values: action.values, firedAt: new Date(action.timestamp) });
  }

  it("has the 23 cases, 7 of them valid, this suite was written against", () => {
    expect(cases).toHaveLength(23);
    expect(valid.map((c) => c.id)).toEqual([
      "A.full-example",
      "A.required-only",
      "A.timestamp-fractional-seconds",
      "A.transport-keys-allowed",
      "A.null-in-values",
      "A.target-block-id",
      "A.target-block-id-without-source",
    ]);
    expect(pending.map((c) => c.id)).toEqual(PENDING_LISTENERS);
  });

  it.each(supported.map((c) => [c.id, c.action] as const))("rebuilds %s from the equivalent fired event", (_id, expected) => {
    const message = rebuild(expected);

    expect(actionMessageSchema.safeParse(message).success).toBe(true);
    // The builder never adds transport keys, so A.transport-keys-allowed is rebuilt up to its
    // `request_id` and `meta`: everything the protocol defines.
    const { fractal, action: protocolAction } = expected as { fractal: string; action: unknown };
    expect(message).toEqual({ fractal, action: protocolAction });
  });

  it.each(pending.map((c) => [c.id, c.action] as const))("rebuilds %s without its target_block_id (listeners pending)", (_id, expected) => {
    const message = rebuild(expected);

    expect(actionMessageSchema.safeParse(message).success).toBe(true);
    const { fractal, action: protocolAction } = expected as { fractal: string; action: Record<string, unknown> };
    const withoutTarget = Object.fromEntries(Object.entries(protocolAction).filter(([key]) => key !== "target_block_id"));
    expect(message).toEqual({ fractal, action: withoutTarget });
  });

  it("agrees with the spec on every case: valid ones pass actionMessageSchema, invalid ones fail it", () => {
    for (const c of cases) expect([c.id, actionMessageSchema.safeParse(c.action).success]).toEqual([c.id, c.expect === "valid"]);
  });
});

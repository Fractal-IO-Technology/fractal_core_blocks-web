import { describe, expect, it } from "vitest";
import { bellToggleTap, checkBoxToggle } from "../../src/domain/interaction/index.ts";

const context = { field: "newsletter" };
const onChange = [
  { event_id: "toggled", event_type: "on_change", event_data: context },
  { event_id: "toggled_again", event_type: "on_change" },
  { event_id: "tapped", event_type: "on_tap" },
];

describe("checkBoxToggle", () => {
  // Characterized against the composer's checkBoxToggle: false → true, true → null with tristate
  // (else false), null → false; absent is_checked is false, null is mixed only with tristate.
  it.each([
    [{}, true],
    [{ is_checked: false }, true],
    [{ is_checked: true }, false],
    [{ is_checked: true, tristate: true }, null],
    [{ is_checked: null, tristate: true }, false],
    [{ is_checked: null }, true],
    [{ is_checked: "yes" }, true],
  ])("toggles %o to %s", (state, value) => {
    expect(checkBoxToggle({ ...state, events: onChange }).value).toBe(value);
  });

  it("posts the first declared on_change with event_data unchanged", () => {
    const { events } = checkBoxToggle({ is_checked: false, events: onChange });
    expect(events).toStrictEqual([{ event_id: "toggled", event_type: "on_change", event_data: context }]);
    expect(events[0]?.event_data).toBe(context);
  });

  it("posts nothing without a declared on_change, but still toggles", () => {
    expect(checkBoxToggle({ is_checked: true, events: [{ event_id: "tapped", event_type: "on_tap" }] })).toEqual({ value: false, events: [] });
    expect(checkBoxToggle({ is_checked: true, events: "nope" })).toEqual({ value: false, events: [] });
  });

  it("keeps its value and posts nothing when disabled", () => {
    expect(checkBoxToggle({ is_checked: null, tristate: true, is_enabled: false, events: onChange })).toEqual({ value: null, events: [] });
    expect(checkBoxToggle({ is_checked: true, is_enabled: false, events: onChange })).toEqual({ value: true, events: [] });
  });
});

describe("bellToggleTap", () => {
  it.each([
    [{}, true],
    [{ is_on: false }, true],
    [{ is_on: true }, false],
    [{ is_on: "on" }, true],
  ])("switches %o to %s", (state, value) => {
    expect(bellToggleTap({ ...state, events: onChange }).value).toBe(value);
  });

  it("posts the first declared on_change with event_data unchanged", () => {
    const { events } = bellToggleTap({ is_on: true, events: onChange });
    expect(events).toStrictEqual([{ event_id: "toggled", event_type: "on_change", event_data: context }]);
    expect(events[0]?.event_data).toBe(context);
  });

  it("posts nothing without a declared on_change, but still switches", () => {
    expect(bellToggleTap({ is_on: false })).toEqual({ value: true, events: [] });
  });

  it("keeps its value and posts nothing when disabled", () => {
    expect(bellToggleTap({ is_on: true, is_enabled: false, events: onChange })).toEqual({ value: true, events: [] });
  });
});

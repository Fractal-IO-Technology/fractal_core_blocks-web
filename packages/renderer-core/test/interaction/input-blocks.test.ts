import { describe, expect, it } from "vitest";
import { blockInteraction, holdsValue, inputValueKey, inputValueOf, isInputBlock, respondsTo } from "../../src/domain/interaction/index.ts";

const onChange = { event_id: "changed", event_type: "on_change", event_data: { field: "x" } };
const onComplete = { event_id: "completed", event_type: "on_complete" };
const onTap = { event_id: "tapped", event_type: "on_tap" };
const entries = [
  { value: "es", label: "Spain" },
  { value: "fr", label: "France" },
];

describe("inputValueOf: the value an input block puts in an action's values (spec README, Input blocks)", () => {
  it.each([
    ["text_field", { text: "Alex" }, "Alex"],
    ["text_field", {}, ""],
    ["search", { text: "shoes" }, "shoes"],
    ["search", {}, ""],
    ["pin_input", { value: "12a34", length: 4 }, "1234"],
    ["pin_input", {}, ""],
    ["check_box", { is_checked: true }, true],
    ["check_box", {}, false],
    ["check_box", { is_checked: null, tristate: true }, null],
    ["bell_toggle", { is_on: true }, true],
    ["bell_toggle", {}, false],
    ["dropdown_menu", { entries, initial_selection: "fr" }, "fr"],
    ["dropdown_menu", { entries, initial_selection: "it" }, null],
    ["dropdown_menu", { entries }, null],
  ])("%s %o holds %o", (type, data, value) => {
    expect(inputValueOf(type, data)).toBe(value);
  });

  it("is undefined for a block that is not an input", () => {
    expect(inputValueOf("text_button", { text: "OK" })).toBeUndefined();
    expect(isInputBlock("text_button")).toBe(false);
    expect(["text_field", "search", "pin_input", "check_box", "bell_toggle", "dropdown_menu"].every(isInputBlock)).toBe(true);
  });
});

describe("blockInteraction: what a gesture or an edit on a block does", () => {
  it("a tap on any other block posts its first declared on_tap and patches nothing", () => {
    expect(blockInteraction("text_button", { events: [onTap] }, { kind: "gesture", gesture: "on_tap" })).toStrictEqual({ events: [onTap] });
  });

  it("a double tap and a long press post the events a block declares for them", () => {
    const doubleTap = { event_id: "liked", event_type: "on_double_tap" };
    const largeTap = { event_id: "menu", event_type: "on_large_tap" };
    const data = { events: [doubleTap, largeTap] };
    expect(blockInteraction("card", data, { kind: "gesture", gesture: "on_double_tap" }).events).toStrictEqual([doubleTap]);
    expect(blockInteraction("card", data, { kind: "gesture", gesture: "on_large_tap" }).events).toStrictEqual([largeTap]);
  });

  it("a tap toggles a check_box and a bell_toggle, patching their state", () => {
    expect(blockInteraction("check_box", { is_checked: false, events: [onChange] }, { kind: "gesture", gesture: "on_tap" })).toStrictEqual({ patch: { is_checked: true }, events: [onChange] });
    expect(blockInteraction("bell_toggle", { is_on: true }, { kind: "gesture", gesture: "on_tap" })).toStrictEqual({ patch: { is_on: false }, events: [] });
  });

  it("a tap on a search bar posts its on_tap; on a text_field, pin_input or dropdown_menu it posts nothing (it takes focus or opens)", () => {
    expect(blockInteraction("search", { events: [onTap] }, { kind: "gesture", gesture: "on_tap" }).events).toStrictEqual([onTap]);
    for (const type of ["text_field", "pin_input", "dropdown_menu"]) {
      expect(blockInteraction(type, { events: [onTap] }, { kind: "gesture", gesture: "on_tap" })).toStrictEqual({ events: [] });
    }
  });

  it("an edit patches the text of a text_field and a search, and the value of a pin_input", () => {
    expect(blockInteraction("text_field", { text: "A", events: [onChange] }, { kind: "edit", text: "Al" })).toStrictEqual({ patch: { text: "Al" }, events: [onChange] });
    expect(blockInteraction("search", { events: [onChange] }, { kind: "edit", text: "sh" })).toStrictEqual({ patch: { text: "sh" }, events: [onChange] });
    expect(blockInteraction("pin_input", { length: 2, events: [onChange, onComplete] }, { kind: "edit", text: "4x2" })).toStrictEqual({
      patch: { value: "42" },
      events: [onChange, onComplete],
    });
  });

  it("a submit posts the on_complete of a text_field or a search", () => {
    expect(blockInteraction("text_field", { events: [onComplete] }, { kind: "submit" })).toStrictEqual({ events: [onComplete] });
    expect(blockInteraction("search", { events: [onComplete] }, { kind: "submit" })).toStrictEqual({ events: [onComplete] });
    expect(blockInteraction("pin_input", { events: [onComplete] }, { kind: "submit" })).toStrictEqual({ events: [] });
  });

  it("a selection patches a dropdown_menu's initial_selection and posts its on_change", () => {
    expect(blockInteraction("dropdown_menu", { entries, events: [onChange] }, { kind: "select", value: "fr" })).toStrictEqual({ patch: { initial_selection: "fr" }, events: [onChange] });
    expect(blockInteraction("dropdown_menu", { entries, events: [onChange] }, { kind: "select", value: "it" })).toStrictEqual({ events: [] });
  });

  it("an edit, submit or selection on a block that does not take it does nothing", () => {
    expect(blockInteraction("text", { events: [onChange] }, { kind: "edit", text: "x" })).toStrictEqual({ events: [] });
    expect(blockInteraction("check_box", { events: [onChange] }, { kind: "select", value: "x" })).toStrictEqual({ events: [] });
  });
});

describe("respondsTo: whether an interaction would change anything", () => {
  it("is true when it posts an event or changes the block's data", () => {
    expect(respondsTo("text_button", { events: [onTap] }, { kind: "gesture", gesture: "on_tap" })).toBe(true);
    expect(respondsTo("check_box", {}, { kind: "gesture", gesture: "on_tap" })).toBe(true);
  });

  it("is false for a block that declares nothing for it, and for a disabled block", () => {
    expect(respondsTo("text", {}, { kind: "gesture", gesture: "on_tap" })).toBe(false);
    expect(respondsTo("text_button", { is_enabled: false, events: [onTap] }, { kind: "gesture", gesture: "on_tap" })).toBe(false);
    expect(respondsTo("check_box", { is_enabled: false, is_checked: true, events: [onChange] }, { kind: "gesture", gesture: "on_tap" })).toBe(false);
  });
});

describe("inputValueKey: the data key that gives an input block its own value (spec README, Listening)", () => {
  it("names the key each input's state is patched under", () => {
    const keys = ["text_field", "search", "pin_input", "check_box", "bell_toggle", "dropdown_menu"].map(inputValueKey);
    expect(keys).toEqual(["text", "text", "value", "is_checked", "is_on", "initial_selection"]);
  });

  it("is undefined for a block that is not an input", () => {
    expect(inputValueKey("text")).toBeUndefined();
    expect(inputValueKey("column")).toBeUndefined();
  });

  it("names the key every edit, tap and selection patches", () => {
    const patched = [
      blockInteraction("text_field", {}, { kind: "edit", text: "a" }).patch,
      blockInteraction("search", {}, { kind: "edit", text: "a" }).patch,
      blockInteraction("pin_input", {}, { kind: "edit", text: "1" }).patch,
      blockInteraction("check_box", {}, { kind: "gesture", gesture: "on_tap" }).patch,
      blockInteraction("bell_toggle", {}, { kind: "gesture", gesture: "on_tap" }).patch,
      blockInteraction("dropdown_menu", { entries }, { kind: "select", value: "fr" }).patch,
    ];
    expect(patched.map((patch) => Object.keys(patch ?? {}))).toEqual([["text"], ["text"], ["value"], ["is_checked"], ["is_on"], ["initial_selection"]]);
  });
});

describe("holdsValue: whether an input still holds the value a patch gave it", () => {
  it("is true while the block can hold the value", () => {
    expect(holdsValue("text_field", { text: "payload" }, { text: "typed" })).toBe(true);
    expect(holdsValue("check_box", {}, { is_checked: true })).toBe(true);
    expect(holdsValue("dropdown_menu", { entries }, { initial_selection: "fr" })).toBe(true);
  });

  it("is false for a dropdown_menu whose entries no longer have the selected value", () => {
    expect(holdsValue("dropdown_menu", { entries: [{ value: "es", label: "Spain" }], initial_selection: "es" }, { initial_selection: "fr" })).toBe(false);
  });

  it("is false for a pin_input whose length no longer fits the value", () => {
    expect(holdsValue("pin_input", { length: 2 }, { value: "1234" })).toBe(false);
  });

  it("is false for a block that is not an input", () => {
    expect(holdsValue("text", {}, { text: "x" })).toBe(false);
  });
});

describe("avatar and avatar_group take on_tap only (odd/tasks/avatar-block.md S8, S9)", () => {
  const onDoubleTap = { event_id: "double", event_type: "on_double_tap" };
  const onLargeTap = { event_id: "long", event_type: "on_large_tap" };
  const events = [onDoubleTap, onLargeTap, onTap];

  it.each(["avatar", "avatar_group"])("a tap on an %s posts its on_tap, and a double tap or a long press posts nothing", (type) => {
    expect(blockInteraction(type, { events }, { kind: "gesture", gesture: "on_tap" })).toEqual({ events: [onTap] });
    expect(blockInteraction(type, { events }, { kind: "gesture", gesture: "on_double_tap" })).toEqual({ events: [] });
    expect(blockInteraction(type, { events }, { kind: "gesture", gesture: "on_large_tap" })).toEqual({ events: [] });
    expect(respondsTo(type, { events: [onDoubleTap, onLargeTap] }, { kind: "gesture", gesture: "on_double_tap" })).toBe(false);
    expect(respondsTo(type, { events }, { kind: "gesture", gesture: "on_tap" })).toBe(true);
  });

  it("is not an input block", () => {
    expect(isInputBlock("avatar")).toBe(false);
    expect(isInputBlock("avatar_group")).toBe(false);
  });

  it("leaves the double tap and the long press of any other block as they were", () => {
    expect(blockInteraction("icon_button", { events }, { kind: "gesture", gesture: "on_double_tap" })).toEqual({ events: [onDoubleTap] });
  });
});

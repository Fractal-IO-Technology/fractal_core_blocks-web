import { describe, expect, it } from "vitest";
import { dropdownMenuSelect, searchEdit, searchSubmit, searchTap } from "../../src/domain/interaction/index.ts";

const tapData = { from: "bar" };
const changeData = { list: "cities" };
const completeData = { list: "cities", submit: true };
const searchEvents = [
  { event_id: "opened", event_type: "on_tap", event_data: tapData },
  { event_id: "queried", event_type: "on_change", event_data: changeData },
  { event_id: "queried_twice", event_type: "on_change" },
  { event_id: "searched", event_type: "on_complete", event_data: completeData },
];

describe("search", () => {
  // Characterized against the composer's searchTap, searchEdit and searchSubmit (S27 D6).
  it("a tap posts the first on_tap, editable or read-only, with event_data unchanged", () => {
    const posted = searchTap({ events: searchEvents });
    expect(posted).toStrictEqual([{ event_id: "opened", event_type: "on_tap", event_data: tapData }]);
    expect(posted[0]?.event_data).toBe(tapData);
    expect(searchTap({ is_editable: false, events: searchEvents })).toHaveLength(1);
    expect(searchTap({ is_enabled: false, events: searchEvents })).toEqual([]);
  });

  it("an edit holds the new text and posts the first on_change", () => {
    const result = searchEdit({ text: "Mad", events: searchEvents }, "Madrid");
    expect(result).toStrictEqual({ value: "Madrid", events: [{ event_id: "queried", event_type: "on_change", event_data: changeData }] });
    expect(result.events[0]?.event_data).toBe(changeData);
  });

  it("an edit to the same text posts nothing", () => {
    expect(searchEdit({ text: "Madrid", events: searchEvents }, "Madrid")).toEqual({ value: "Madrid", events: [] });
    expect(searchEdit({ events: searchEvents }, "")).toEqual({ value: "", events: [] });
  });

  it("a read-only or disabled bar keeps its text and posts nothing on edit", () => {
    expect(searchEdit({ text: "Mad", is_editable: false, events: searchEvents }, "Madrid")).toEqual({ value: "Mad", events: [] });
    expect(searchEdit({ text: "Mad", is_enabled: false, events: searchEvents }, "Madrid")).toEqual({ value: "Mad", events: [] });
  });

  it("a submit posts the first on_complete, even with an empty text", () => {
    const posted = searchSubmit({ events: searchEvents });
    expect(posted).toStrictEqual([{ event_id: "searched", event_type: "on_complete", event_data: completeData }]);
    expect(posted[0]?.event_data).toBe(completeData);
  });

  it("a read-only or disabled bar posts nothing on submit", () => {
    expect(searchSubmit({ is_editable: false, events: searchEvents })).toEqual([]);
    expect(searchSubmit({ is_enabled: false, events: searchEvents })).toEqual([]);
  });
});

describe("dropdownMenuSelect", () => {
  const menuData = { menu: "city" };
  const menu = {
    entries: [
      { value: "mad", label: "Madrid" },
      { value: "bcn", label: "Barcelona", is_enabled: false },
      { value: "", label: "Nowhere" },
      { label: "No value" },
    ],
    events: [
      { event_id: "picked", event_type: "on_change", event_data: menuData },
      { event_id: "picked_twice", event_type: "on_change" },
    ],
  };

  // Characterized against the composer's dropdownMenuSelect (S26 D3).
  it("selects the entry and posts the first on_change with event_data unchanged", () => {
    const result = dropdownMenuSelect(menu, "mad");
    expect(result).toStrictEqual({ value: "mad", label: "Madrid", events: [{ event_id: "picked", event_type: "on_change", event_data: menuData }] });
    expect(result.events[0]?.event_data).toBe(menuData);
  });

  it("reads the deprecated items as entries whose value is the label", () => {
    expect(dropdownMenuSelect({ items: ["Rome", 3], events: menu.events }, "Rome")).toMatchObject({ value: "Rome", label: "Rome", events: [{ event_id: "picked" }] });
  });

  it("selects nothing for a disabled or unknown entry and keeps the current selection", () => {
    expect(dropdownMenuSelect(menu, "bcn")).toEqual({ value: null, events: [] });
    expect(dropdownMenuSelect(menu, "lis")).toEqual({ value: null, events: [] });
    expect(dropdownMenuSelect({ ...menu, initial_selection: "mad" }, "bcn")).toEqual({ value: "mad", label: "Madrid", events: [] });
  });

  it("selects nothing when disabled", () => {
    expect(dropdownMenuSelect({ ...menu, is_enabled: false, initial_selection: "mad" }, "mad")).toEqual({ value: "mad", label: "Madrid", events: [] });
    expect(dropdownMenuSelect({ ...menu, is_enabled: false }, "mad")).toEqual({ value: null, events: [] });
  });

  it("an initial_selection naming no entry is no selection", () => {
    expect(dropdownMenuSelect({ ...menu, initial_selection: "lis" }, "lis")).toEqual({ value: null, events: [] });
  });

  it("selecting the entry already selected still posts, as Android does", () => {
    expect(dropdownMenuSelect({ ...menu, initial_selection: "mad" }, "mad").events).toHaveLength(1);
  });
});

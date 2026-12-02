import { describe, expect, it } from "vitest";
import { pinInputEdit, textFieldEdit, textFieldSubmit } from "../../src/domain/interaction/index.ts";

const changeData = { step: "name" };
const completeData = { step: "done" };
const events = [
  { event_id: "typed", event_type: "on_change", event_data: changeData },
  { event_id: "typed_twice", event_type: "on_change" },
  { event_id: "submitted", event_type: "on_complete", event_data: completeData },
];

describe("textFieldEdit", () => {
  it("holds the new text and posts the first declared on_change with event_data unchanged", () => {
    const result = textFieldEdit({ text: "Al", events }, "Alex");
    expect(result).toStrictEqual({ value: "Alex", events: [{ event_id: "typed", event_type: "on_change", event_data: changeData }] });
    expect(result.events[0]?.event_data).toBe(changeData);
  });

  it("starts from an empty text when the block has none", () => {
    expect(textFieldEdit({ events }, "A").events).toHaveLength(1);
    expect(textFieldEdit({ events }, "")).toEqual({ value: "", events: [] });
  });

  it("posts nothing when the text does not change", () => {
    expect(textFieldEdit({ text: "Alex", events }, "Alex")).toEqual({ value: "Alex", events: [] });
  });

  it("truncates to decoration.max_length in user-perceived characters", () => {
    expect(textFieldEdit({ decoration: { max_length: 3 }, events }, "abcdef").value).toBe("abc");
    expect(textFieldEdit({ decoration: { max_length: 2 }, events }, "ééé").value).toBe("éé");
    expect(textFieldEdit({ decoration: { max_length: 1 }, events }, "👍🏽👍").value).toBe("👍🏽");
    expect(textFieldEdit({ decoration: { max_length: -1 }, events }, "abc").value).toBe("");
  });

  it("posts nothing when the truncated text equals the current one", () => {
    expect(textFieldEdit({ text: "abc", decoration: { max_length: 3 }, events }, "abcd")).toEqual({ value: "abc", events: [] });
  });

  it("keeps its text and posts nothing when disabled or read-only", () => {
    expect(textFieldEdit({ text: "Al", config: { is_enabled: false }, events }, "Alex")).toEqual({ value: "Al", events: [] });
    expect(textFieldEdit({ text: "Al", config: { read_only: true }, events }, "Alex")).toEqual({ value: "Al", events: [] });
  });
});

describe("textFieldSubmit", () => {
  it("posts the first declared on_complete with event_data unchanged", () => {
    const posted = textFieldSubmit({ text: "Alex", events });
    expect(posted).toStrictEqual([{ event_id: "submitted", event_type: "on_complete", event_data: completeData }]);
    expect(posted[0]?.event_data).toBe(completeData);
  });

  it("posts nothing without a declared on_complete, or when disabled or read-only", () => {
    expect(textFieldSubmit({ events: [{ event_id: "typed", event_type: "on_change" }] })).toEqual([]);
    expect(textFieldSubmit({ config: { is_enabled: false }, events })).toEqual([]);
    expect(textFieldSubmit({ config: { read_only: true }, events })).toEqual([]);
  });
});

describe("pinInputEdit", () => {
  // Characterized against the composer's pinInputEdit (S25).
  it("posts on_change for a partial value", () => {
    const result = pinInputEdit({ events }, "12");
    expect(result).toStrictEqual({ value: "12", events: [{ event_id: "typed", event_type: "on_change", event_data: changeData }] });
    expect(result.events[0]?.event_data).toBe(changeData);
  });

  it("posts on_change then on_complete when the value fills the length", () => {
    const result = pinInputEdit({ value: "123", events }, "1234");
    expect(result.value).toBe("1234");
    expect(result.events.map((event) => event.event_id)).toEqual(["typed", "submitted"]);
    expect(result.events[1]?.event_data).toBe(completeData);
  });

  it("does not complete when auto_submit is false", () => {
    expect(pinInputEdit({ config: { auto_submit: false }, events }, "1234").events.map((event) => event.event_id)).toEqual(["typed"]);
  });

  it("does not complete again when a full value changes to another full value", () => {
    expect(pinInputEdit({ value: "1234", config: { keyboard_type: "default" }, events }, "1235").events.map((event) => event.event_id)).toEqual(["typed"]);
  });

  it("keeps digits only on a numeric keyboard (the default) and cuts to length", () => {
    expect(pinInputEdit({ events }, "1a2-3 4 5").value).toBe("1234");
    expect(pinInputEdit({ config: { keyboard_type: "phone_pad" }, events }, "+1 (2)").value).toBe("12");
    expect(pinInputEdit({ config: { keyboard_type: "decimal_pad" }, events }, "1.5").value).toBe("15");
    expect(pinInputEdit({ config: { keyboard_type: "default" }, length: 3, events }, "ab-cd").value).toBe("ab-");
  });

  it("reads length as at least 1, default 4", () => {
    expect(pinInputEdit({ length: 6, events }, "12345678").value).toBe("123456");
    expect(pinInputEdit({ length: 0, events }, "12").value).toBe("1");
    expect(pinInputEdit({ length: 2.7, events }, "123").value).toBe("12");
  });

  it("drops a digit carrying a combining mark on a numeric keyboard", () => {
    expect(pinInputEdit({ events }, "1⃣2").value).toBe("2");
  });

  it("posts nothing when the sanitized value does not change", () => {
    expect(pinInputEdit({ value: "12", events }, "12x")).toEqual({ value: "12", events: [] });
  });

  it("keeps its value and posts nothing when disabled", () => {
    expect(pinInputEdit({ value: "1", config: { is_enabled: false }, events }, "1234")).toEqual({ value: "1", events: [] });
  });
});

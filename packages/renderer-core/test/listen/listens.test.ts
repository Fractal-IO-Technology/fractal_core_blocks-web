import { describe, expect, it } from "vitest";
import { applySet, listensTo } from "../../src/domain/listen/index.ts";

const greet = { event_id: "hello_greet", event_type: "on_tap" } as const;

describe("listensTo: the entries of a block's listens that an event matches", () => {
  it("keeps the entries with the same event_id and event_type, in declared order", () => {
    const data = {
      listens: [
        { event_id: "hello_greet", event_type: "on_tap", set: { text: "1" } },
        { event_id: "hello_greet", event_type: "on_double_tap", set: { text: "x" } },
        { event_id: "other", event_type: "on_tap", request: true },
        { event_id: "hello_greet", event_type: "on_tap", request: true },
      ],
    };

    expect(listensTo(data, greet)).toEqual([
      { set: { text: "1" }, request: false },
      { request: true },
    ]);
  });

  it("asks for a request only when request is true", () => {
    const data = { listens: [{ ...greet, request: "yes" }, { ...greet, request: false }, { ...greet }] };
    expect(listensTo(data, greet)).toEqual([{ request: false }, { request: false }, { request: false }]);
  });

  it("skips entries that are not objects or lack a string event_id or event_type, and a set that is not an object", () => {
    const data = { listens: [null, "hello_greet", { event_type: "on_tap" }, { event_id: "hello_greet" }, { ...greet, set: "Hello" }] };
    expect(listensTo(data, greet)).toEqual([{ request: false }]);
  });

  it("finds nothing when listens is absent or not a list", () => {
    expect(listensTo({}, greet)).toEqual([]);
    expect(listensTo({ listens: greet }, greet)).toEqual([]);
  });
});

describe("applySet: a renderer's set", () => {
  const block = { type: "text", data: { id: "greeting", text: "Hello.", listens: [greet] } };

  it("replaces the keys it names and keeps every other key, listens included, without touching its arguments", () => {
    const set = { text: { $format: "Hi, {values.name}." } };
    const result = applySet(block, set, { values: { name: "Joni" } });

    expect(result).toEqual({ ok: true, block: { type: "text", data: { id: "greeting", text: "Hi, Joni.", listens: [greet] } } });
    expect(block.data.text).toBe("Hello.");
    expect(set).toEqual({ text: { $format: "Hi, {values.name}." } });
  });

  it("judges the block that results as a renderer judges any block: a wrong JSON type or enumeration value fails", () => {
    const wrongType = applySet(block, { text: 7 }, {});
    const outsideEnum = applySet(block, { alignment: "diagonal" }, {});

    expect(wrongType.ok ? undefined : wrongType.error.code).toBe("SET_TYPE_MISMATCH");
    expect(outsideEnum.ok ? undefined : outsideEnum.error.code).toBe("SET_TYPE_MISMATCH");
  });

  it("fails a block of a type the contract does not know", () => {
    const result = applySet({ type: "hologram", data: {} }, { text: "x" }, {});
    expect(result.ok ? undefined : result.error.code).toBe("SET_TYPE_MISMATCH");
  });

  it("reports the path that led nowhere", () => {
    expect(applySet(block, { text: { $value: "event.missing" } }, { event: {} })).toEqual({
      ok: false,
      error: { code: "SET_PATH_NOT_FOUND", message: 'No value at "event.missing" in the values or the event.', path: "event.missing" },
    });
  });
});

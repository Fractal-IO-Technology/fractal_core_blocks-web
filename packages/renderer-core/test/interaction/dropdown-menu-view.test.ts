import { describe, expect, it } from "vitest";
import { defaultRegistry, renderBlock, ROOT_CONTEXT } from "../../src/index.ts";
import { dropdownMenuTyping, dropdownMenuView } from "../../src/domain/interaction/index.ts";
import type { BoxPart } from "../../src/domain/render-tree.ts";

const entries = [
  { value: "es", label: "Spain" },
  { value: "fr", label: "France", is_enabled: false },
  { value: "fi", label: "Finland" },
];

function menuFrame(data: Record<string, unknown>): BoxPart {
  const part = renderBlock({ type: "dropdown_menu", data: { entries, ...data } }, ROOT_CONTEXT, defaultRegistry);
  if (part === null) throw new Error("not drawn");
  return part;
}

describe("dropdownMenuView", () => {
  it("is undefined for a part with no menu", () => {
    expect(dropdownMenuView({ kind: "box", style: {}, children: [] })).toBeUndefined();
  });

  it("splits a dropdown_menu frame into its closed and open content, the panel and its entries", () => {
    const frame = menuFrame({});
    const view = dropdownMenuView(frame);

    expect(view?.closed).toBe(frame.children);
    expect(view?.open).toBe(frame.menu?.openChildren);
    expect(view?.panel).toBe(frame.menu?.panel.style);
    expect(view?.entries.map(({ value, label, enabled }) => ({ value, label, enabled }))).toStrictEqual([
      { value: "es", label: "Spain", enabled: true },
      { value: "fr", label: "France", enabled: false },
      { value: "fi", label: "Finland", enabled: true },
    ]);
    expect(view?.query).toBeUndefined();
  });

  it("carries the query of a field that takes text", () => {
    expect(dropdownMenuView(menuFrame({ request_focus_on_tap: true, enable_filter: true, initial_selection: "es" }))?.query).toStrictEqual({ text: "Spain", filter: true, search: true });
  });
});

describe("dropdownMenuTyping", () => {
  const shown = (data: Record<string, unknown>, text: string, typed: boolean) => {
    const view = dropdownMenuView(menuFrame({ request_focus_on_tap: true, ...data }));
    if (view === undefined) throw new Error("no menu");
    return dropdownMenuTyping(view.query, view.entries, text, typed);
  };

  it("returns the entries as they are without a query", () => {
    const view = dropdownMenuView(menuFrame({}));
    expect(view === undefined ? undefined : dropdownMenuTyping(view.query, view.entries, "Fin", true)).toBe(view?.entries);
  });

  it("filters by label, ignoring case, once the user typed (enable_filter)", () => {
    expect(shown({ enable_filter: true }, "fin", true).map((entry) => entry.value)).toStrictEqual(["fi"]);
    expect(shown({ enable_filter: true }, "fin", false).map((entry) => entry.value)).toStrictEqual(["es", "fr", "fi"]);
  });

  it("highlights the first enabled match (enable_search), and nothing for an empty text", () => {
    const highlighted = (text: string) => shown({}, text, true).map((entry) => entry.style.backgroundColor);
    expect(highlighted("f")).toStrictEqual([undefined, undefined, "rgba(29, 27, 32, 0.12)"]);
    expect(highlighted("")).toStrictEqual([undefined, undefined, undefined]);
    expect(shown({ enable_search: false }, "f", true).map((entry) => entry.style.backgroundColor)).toStrictEqual([undefined, undefined, undefined]);
  });
});

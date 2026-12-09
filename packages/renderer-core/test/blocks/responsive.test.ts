import { describe, expect, it } from "vitest";
import { ROOT_CONTEXT, defaultRegistry, renderBlock, shownBlock } from "../../src/index.ts";
import type { BlockRegistry } from "../../src/index.ts";

const text = (value: string) => ({ type: "text", data: { text: value } });
const responsive = (data: Record<string, unknown>) => ({ type: "responsive", data });
const column = (...children: unknown[]) => ({ type: "column", data: { children } });
const expanded = (child: unknown) => ({ type: "expanded", data: { child } });
const draw = (block: unknown, registry: BlockRegistry = defaultRegistry) => renderBlock(block, ROOT_CONTEXT, registry);

const phone = text("phone");
const tablet = text("tablet");
const both = responsive({ compact: phone, expanded: tablet });

describe("responsive", () => {
  it("is registered last, after the 29 blocks that draw", () => {
    expect(defaultRegistry.types().at(-1)).toBe("responsive");
    expect(defaultRegistry.types()).toHaveLength(30);
  });

  it("draws exactly what the child of the screen's size draws, with no box of its own", () => {
    expect(draw(both, defaultRegistry.forWidth(390))).toEqual(draw(phone));
    expect(draw(both, defaultRegistry.forWidth(840))).toEqual(draw(tablet));
    expect(draw(both, defaultRegistry.forSize("expanded"))).toEqual(draw(tablet));
  });

  it("falls back to the nearest smaller size that has a child, never to a larger one", () => {
    expect(draw(both, defaultRegistry.forWidth(700))).toEqual(draw(phone));
    expect(draw(both, defaultRegistry.forSize("extra_large"))).toEqual(draw(tablet));
  });

  it("draws the smallest size on a registry that was given no width", () => {
    expect(defaultRegistry.size).toBe("compact");
    expect(draw(both)).toEqual(draw(phone));
  });

  it("draws nothing when it has no child to show", () => {
    expect(draw(responsive({ expanded: tablet }))).toBeNull();
    expect(draw(responsive({}))).toBeNull();
  });

  it("is seen through by its parent: a column lays it out as the child it shows", () => {
    const wide = defaultRegistry.forSize("expanded");
    expect(draw(column(text("a"), both), wide)).toEqual(draw(column(text("a"), tablet), wide));
    expect(draw(column(text("a"), both))).toEqual(draw(column(text("a"), phone)));
  });

  it("answers the layout's questions with the child it shows", () => {
    const flexOnTablets = responsive({ compact: phone, expanded: expanded(tablet) });
    const wide = defaultRegistry.forSize("expanded");
    expect(defaultRegistry.layout.isFlex(flexOnTablets)).toBe(false);
    expect(wide.layout.isFlex(flexOnTablets)).toBe(true);
    expect(wide.layout.fillOf(flexOnTablets, "v", true)).toEqual(wide.layout.fillOf(expanded(tablet), "v", true));
    expect(draw(column(flexOnTablets), wide)).toEqual(draw(column(expanded(tablet)), wide));
  });

  it("tells a host which nested block it shows and under which key", () => {
    expect(shownBlock(both, defaultRegistry.forSize("large"))).toEqual({ block: tablet, keys: ["expanded"] });
    expect(shownBlock(both, defaultRegistry)).toEqual({ block: phone, keys: ["compact"] });
    expect(shownBlock(phone, defaultRegistry)).toEqual({ block: phone, keys: [] });
  });
});

describe("BlockRegistry sizes", () => {
  it("gives a new registry for a size and leaves the original as it was", () => {
    const wide = defaultRegistry.forSize("large");
    expect(wide.size).toBe("large");
    expect(defaultRegistry.size).toBe("compact");
    expect(wide.types()).toEqual(defaultRegistry.types());
    expect(defaultRegistry.forWidth(1440).size).toBe("large");
  });

  it("keeps its size when a renderer is added", () => {
    const own = { type: "chart", render: () => null };
    expect(defaultRegistry.forSize("medium").with(own).size).toBe("medium");
  });
});

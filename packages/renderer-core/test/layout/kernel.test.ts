/**
 * Characterization of the layout sizing kernel, ported from the Fractal composer
 * (`src/lib/ios-blocks/render/layout.ts`): fill, sizing, flex plans, block metrics and the part
 * constructors. Every expected value in `composer-kernel.json` was produced by the composer's own
 * functions and is compared deeply and as JSON, so the key order the snapshot gate compares byte
 * for byte is pinned as well.
 */
import { describe, expect, it } from "vitest";
import { defaultRegistry } from "../../src/index.ts";
import type { Axis } from "../../src/index.ts";
import { FULL_FILL, NO_FILL, axisBounds, children, containerBounds, flexOf, sizeOf } from "../../src/domain/layout/fill.ts";
import { flexPlans } from "../../src/domain/layout/flex.ts";
import { atLeastZero, cardMargin, divider, iconBlockSize, iconButtonMetrics, nonNegative, textButtonMetrics } from "../../src/domain/layout/metrics.ts";
import { ICON_COLOR, ICON_SIZE, box, icon, slot, text, unlabeledGlyph } from "../../src/domain/layout/parts.ts";
import { FIXED, direction, sizing, within } from "../../src/domain/layout/sizing.ts";
import recordedJson from "./composer-kernel.json" with { type: "json" };
import { byFunction, expectRecorded, label } from "./recorded.ts";
import type { Recorded } from "./recorded.ts";

const recorded = recordedJson as Recorded;

/** The composer's per-type answers are the built-in strategies' now, asked through the default registry. */
const layout = defaultRegistry.layout;

const kernel: Readonly<Record<string, (...args: never[]) => unknown>> = {
  fillOf: (block: unknown, axis: Axis, flexChild?: boolean) => layout.fillOf(block, axis, flexChild),
  fixedMain: (block: unknown, axis: Axis) => layout.fixedMain(block, axis),
  packs: (block: unknown, axis: Axis) => layout.packs(block, axis),
  mainFill: (block: unknown, axis: Axis) => layout.mainFill(block, axis),
  isFlex: (block: unknown) => layout.isFlex(block),
  sizing,
  within,
  axisBounds,
  containerBounds,
  sizeOf,
  children,
  flexOf,
  direction,
  flexPlans: (blocks: readonly unknown[], axis: Axis, spacing: number) => flexPlans(blocks, axis, spacing, layout),
  iconButtonMetrics,
  textButtonMetrics,
  divider,
  cardMargin,
  nonNegative,
  iconBlockSize,
  atLeastZero,
  box,
  slot,
  text,
  icon,
  unlabeledGlyph,
  constants: () => ({ NO_FILL, FULL_FILL, FIXED, ICON_SIZE, ICON_COLOR }),
};

describe("the layout kernel matches the composer", () => {
  const groups = byFunction(recorded);

  it("covers every recorded function", () => {
    expect([...groups.keys()].sort()).toEqual(Object.keys(kernel).sort());
  });

  for (const [fn, cases] of groups) {
    describe(fn, () => {
      it.each(cases.map((entry) => [label(entry), entry] as const))("%s", (_name, entry) => {
        const implementation = kernel[fn];
        if (implementation === undefined) throw new Error(`no core function for ${fn}`);
        expectRecorded(recorded, entry, implementation);
      });
    });
  }
});

describe("layout.fillOf", () => {
  const { fillOf } = layout;

  const text = (value: string) => ({ type: "text", data: { text: value } });

  it("never fills for anything that is not a contract block", () => {
    expect(fillOf({ type: "chart", data: {} }, "v")).toBe(NO_FILL);
    expect(fillOf(null, "h")).toBe(NO_FILL);
  });

  it("makes a column greedy across when one of its children is", () => {
    expect(fillOf({ type: "column", data: { main_axis_size: "min", children: [text("a"), { type: "container", data: {} }] } }, "v")).toEqual({ w: true, h: false });
  });

  it("gives an expanded the main axis only as a direct child of a row / column", () => {
    const expanded = { type: "expanded", data: { child: text("a") } };
    expect(fillOf(expanded, "h")).toEqual(NO_FILL);
    expect(fillOf(expanded, "h", true)).toEqual({ w: true, h: false });
  });

  it("draws a container with invalid data as an empty one, which fills", () => {
    expect(fillOf({ type: "container", data: { size: "big" } }, "v")).toEqual(FULL_FILL);
  });
});

describe("sizing", () => {
  it("grows a block greedy on a row's main axis and lets it shrink below its content", () => {
    expect(JSON.stringify(sizing({ w: true, h: false }, { axis: "h" }))).toBe('{"minWidth":0,"flex":"1 1 0px"}');
  });

  it("ignores fill on an unbounded axis, where a greedy block still reaches its maximum", () => {
    expect(sizing({ w: true, h: false }, { axis: "v", hugW: true }, { maxWidth: 200 })).toEqual({ flex: "0 1 auto", maxWidth: 200, width: 200 });
  });
});

describe("flexPlans", () => {
  const flexible = { type: "flexible", data: {} };

  it("plans nothing without a packing flexible", () => {
    expect(flexPlans([{ type: "spacer", data: {} }], "h", 0, layout)).toBeUndefined();
  });

  it("splits the space left by fixed siblings and gaps between the flex children", () => {
    const icon20 = { type: "icon", data: { icon_size: 20 } };
    expect(flexPlans([flexible, { type: "spacer", data: { flex: 3 } }, icon20], "h", 8, layout)).toEqual([
      { flexShare: "calc((100% - 36px) * 1 / 4)" },
      { flexShare: "calc((100% - 36px) * 3 / 4)" },
      { rigid: true },
    ]);
  });
});

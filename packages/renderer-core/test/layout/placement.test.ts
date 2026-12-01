/**
 * Characterization of the post-processing every block goes through (`renderBlock`) and the slot
 * defaults, ported from the Fractal composer (`src/lib/ios-blocks/render/layout.ts`). Every expected
 * value in `composer-placement.json` was produced by the composer's own functions, compared deeply
 * and as JSON (key order). `chain` cases hold the composer's `renderBlock` chain applied to a fixed
 * block model; `modelInput` cases hold the data and fill its `blockModel` hands a block function.
 * Both run through the core's `renderBlock` with a fake renderer.
 */
import { describe, expect, it } from "vitest";
import { BlockRegistry, renderBlock } from "../../src/index.ts";
import type { BlockData, BoxPart, Fill, RenderContext } from "../../src/index.ts";
import {
  HUGGING,
  atMostParent,
  cappedAtParent,
  hasNoBaseline,
  holdsPinInput,
  minLength,
  rigid,
  scrollsAlong,
  stretchedAcross,
  tightened,
  withCaps,
} from "../../src/domain/layout/placement.ts";
import { withSlotDefaults } from "../../src/domain/layout/slot-defaults.ts";
import { dataOf } from "../../src/domain/block-data.ts";
import recordedJson from "./composer-placement.json" with { type: "json" };
import { byFunction, expectRecorded, label } from "./recorded.ts";
import type { Recorded } from "./recorded.ts";

const recorded = recordedJson as Recorded;

/** The type a registry renders `block` as: its contract type, else its raw `type` (a custom block). */
const typeOf = (block: unknown): string => dataOf(block)?.type ?? String((block as { type?: unknown }).type);

/** The core's `renderBlock` with a renderer that returns `model` for `block`'s type. */
function chain(model: BoxPart, block: unknown, context: RenderContext): unknown {
  return renderBlock(block, context, BlockRegistry.of({ type: typeOf(block), render: () => model }));
}

/** What the core's `renderBlock` hands the renderer of `block`'s type. */
function modelInput(block: unknown, context: RenderContext): unknown {
  let input: { data: BlockData; fill: Fill } | undefined;
  renderBlock(
    block,
    context,
    BlockRegistry.of({
      type: typeOf(block),
      render: (data, _context, fill) => {
        input = { data, fill };
        return null;
      },
    }),
  );
  return input;
}

const placement: Readonly<Record<string, (...args: never[]) => unknown>> = {
  hasNoBaseline,
  holdsPinInput,
  scrollsAlong,
  HUGGING: () => [...HUGGING],
  atMostParent,
  rigid,
  tightened,
  stretchedAcross,
  withCaps,
  minLength,
  cappedAtParent,
  withSlotDefaults,
  chain,
  modelInput,
};

describe("block post-processing matches the composer", () => {
  const groups = byFunction(recorded);

  it("covers every recorded function", () => {
    expect([...groups.keys()].sort()).toEqual(Object.keys(placement).sort());
  });

  for (const [fn, cases] of groups) {
    describe(fn, () => {
      it.each(cases.map((entry) => [label(entry), entry] as const))("%s", (_name, entry) => {
        const implementation = placement[fn];
        if (implementation === undefined) throw new Error(`no core function for ${fn}`);
        expectRecorded(recorded, entry, implementation);
      });
    });
  }
});

describe("post-processing", () => {
  const part = (style: BoxPart["style"]): BoxPart => ({ kind: "box", style, children: [] });

  it("keeps a block's main-axis length when rigid, whatever its flex shorthand", () => {
    expect(rigid(part({ flex: "1 1 0px" })).style.flex).toBe("1 0 0px");
    expect(rigid(part({})).style.flex).toBe("0 0 auto");
  });

  it("caps a hugging block over a scroll along that axis at its parent's length", () => {
    const column = { type: "column", data: { children: [{ type: "single_child_scroll", data: { child: { type: "text", data: { text: "a" } } } }] } };
    expect(cappedAtParent(part({}), column, { axis: "v" }).style).toEqual({ maxHeight: "100%" });
    expect(cappedAtParent(part({}), column, { axis: "v", hugH: true }).style).toEqual({});
  });

  it("takes a list row's text defaults for each style field a slot text leaves out", () => {
    expect(withSlotDefaults("text", { text: "a", style: { font_size: 20 } }, { text: { font_size: 15, height: 1.2 } })).toEqual({ text: "a", style: { font_size: 20, height: 1.2 } });
  });
});

/**
 * Characterization of the post-processing every block goes through (`renderBlock`) and the slot
 * defaults, ported from the Fractal composer (`src/lib/ios-blocks/render/layout.ts`). Every expected
 * value in `composer-placement.json` was produced by the composer's own functions, compared deeply
 * and as JSON (key order). `chain` cases hold the composer's `renderBlock` chain applied to a fixed
 * block model; `modelInput` cases hold the data and fill its `blockModel` hands a block function.
 * Both run through the core's `renderBlock` with a fake renderer.
 */
import { describe, expect, it } from "vitest";
import { BlockRegistry, defaultRegistry, renderBlock } from "../../src/index.ts";
import type { BlockData, BlockRenderer, BoxPart, Fill, RenderContext } from "../../src/index.ts";
import { atMostParent, cappedAtParent, minLength, rigid, stretchedAcross, tightened, withCaps } from "../../src/domain/layout/placement.ts";
import { BUILT_IN_RENDERERS } from "../../src/domain/blocks/index.ts";
import { withSlotDefaults } from "../../src/domain/blocks/slot-defaults.ts";
import { dataOf } from "../../src/domain/block-data.ts";
import recordedJson from "./composer-placement.json" with { type: "json" };
import { byFunction, expectRecorded, label } from "./recorded.ts";
import type { Recorded } from "./recorded.ts";

const recorded = recordedJson as Recorded;

/** The composer's per-type answers are the built-in strategies' now, asked through the default registry. */
const layout = defaultRegistry.layout;

/** The block types the composer's `HUGGING` set held, in its order. */
const HUGGING = ["column", "row", "container", "padding", "card", "expanded", "flexible"];

/** The type a registry renders `block` as: its contract type, else its raw `type` (a custom block). */
const typeOf = (block: unknown): string => dataOf(block)?.type ?? String((block as { type?: unknown }).type);

/**
 * The built-in renderers with `block`'s type drawn by `render` instead (added for a type of your own),
 * so every block keeps its built-in layout, as the composer's functions knew it.
 */
function drawingWith(block: unknown, render: BlockRenderer["render"]): BlockRegistry {
  const type = typeOf(block);
  const builtIn = BUILT_IN_RENDERERS.some((renderer) => renderer.type === type);
  return BlockRegistry.of(...BUILT_IN_RENDERERS.map((renderer) => (renderer.type === type ? { ...renderer, render } : renderer)), ...(builtIn ? [] : [{ type, render }]));
}

/** The core's `renderBlock` with a renderer that returns `model` for `block`'s type. */
function chain(model: BoxPart, block: unknown, context: RenderContext): unknown {
  return renderBlock(block, context, drawingWith(block, () => model));
}

/** What the core's `renderBlock` hands the renderer of `block`'s type. */
function modelInput(block: unknown, context: RenderContext): unknown {
  let input: { data: BlockData; fill: Fill } | undefined;
  renderBlock(
    block,
    context,
    drawingWith(block, (data, _context, fill) => {
      input = { data, fill };
      return null;
    }),
  );
  return input;
}

const placement: Readonly<Record<string, (...args: never[]) => unknown>> = {
  hasNoBaseline: (block: unknown) => layout.hasNoBaseline(block),
  holdsPinInput: (block: unknown) => layout.holdsPinInput(block),
  scrollsAlong: (block: unknown, dim: "w" | "h") => layout.scrollsAlong(block, dim),
  HUGGING: () => HUGGING.filter((type) => layout.hugs(type)),
  atMostParent,
  rigid,
  tightened,
  stretchedAcross,
  withCaps,
  minLength,
  cappedAtParent: (part: BoxPart, block: unknown, context: RenderContext) => cappedAtParent(part, block, context, layout),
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

describe("the hugging block types", () => {
  it("are exactly the composer's, in the default registry", () => {
    expect(defaultRegistry.types().filter((type) => layout.hugs(type)).sort()).toEqual([...HUGGING].sort());
  });
});

describe("post-processing", () => {
  const part = (style: BoxPart["style"]): BoxPart => ({ kind: "box", style, children: [] });

  it("keeps a block's main-axis length when rigid, whatever its flex shorthand", () => {
    expect(rigid(part({ flex: "1 1 0px" })).style.flex).toBe("1 0 0px");
    expect(rigid(part({})).style.flex).toBe("0 0 auto");
  });

  it("caps a hugging block over a scroll along that axis at its parent's length", () => {
    const column = { type: "column", data: { children: [{ type: "single_child_scroll", data: { child: { type: "text", data: { text: "a" } } } }] } };
    expect(cappedAtParent(part({}), column, { axis: "v" }, layout).style).toEqual({ maxHeight: "100%" });
    expect(cappedAtParent(part({}), column, { axis: "v", hugH: true }, layout).style).toEqual({});
  });

  it("takes a list row's text defaults for each style field a slot text leaves out", () => {
    expect(withSlotDefaults("text", { text: "a", style: { font_size: 20 } }, { text: { font_size: 15, height: 1.2 } })).toEqual({ text: "a", style: { font_size: 20, height: 1.2 } });
  });
});

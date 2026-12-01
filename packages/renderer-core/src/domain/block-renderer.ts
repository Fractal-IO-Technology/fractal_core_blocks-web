import type { BoxPart, Fill, RenderContext } from "./render-tree.ts";
import type { LooseData } from "./values.ts";

/** A block's `data` object, as the screen JSON holds it. */
export type BlockData = LooseData;

/**
 * How one block type renders (Strategy): its data, the context its parent offers and its fill in,
 * its part tree out, or `null` when it draws nothing. Nested blocks are `slot` parts; the host
 * renders each one with the slot's context.
 */
export interface BlockRenderer {
  /** The block `type` it renders, unique in a registry. */
  readonly type: string;
  /**
   * `data` is the block's data as iOS decodes it, with the slot defaults its parent gives applied;
   * `fill` is whether the block is greedy on each axis in `context` (`renderBlock` computes both).
   * `renderBlock` then places the part with the context (caps, tight and stretched axes, baseline,
   * rigid), so a renderer draws the block as if none of those applied.
   */
  render(data: BlockData, context: RenderContext, fill: Fill): BoxPart | null;
}

/**
 * The renderers a screen is drawn with, one per block type (Registry). It is open: `with` adds a
 * renderer, such as one for a block type of your own, and returns a new registry, so a registry
 * never changes once built.
 */
export class BlockRegistry {
  readonly #renderers: ReadonlyMap<string, BlockRenderer>;

  private constructor(renderers: ReadonlyMap<string, BlockRenderer>) {
    this.#renderers = renderers;
  }

  /** A registry holding `renderers`; two for the same type throw. */
  static of(...renderers: readonly BlockRenderer[]): BlockRegistry {
    return renderers.reduce((registry, renderer) => registry.with(renderer), new BlockRegistry(new Map()));
  }

  /** A new registry with `renderer` added; one already registered for its type throws. */
  with(renderer: BlockRenderer): BlockRegistry {
    if (this.#renderers.has(renderer.type)) throw new Error(`A renderer for block type "${renderer.type}" is already registered.`);
    return new BlockRegistry(new Map([...this.#renderers, [renderer.type, renderer]]));
  }

  get(type: string): BlockRenderer | undefined {
    return this.#renderers.get(type);
  }

  has(type: string): boolean {
    return this.#renderers.has(type);
  }

  /** The registered types, in registration order. */
  types(): string[] {
    return [...this.#renderers.keys()];
  }
}

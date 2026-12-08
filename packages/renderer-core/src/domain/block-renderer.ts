import { responsiveSizeOf, SMALLEST_RESPONSIVE_SIZE } from "@fractalio/spec/responsive";
import type { ResponsiveSize } from "@fractalio/spec/responsive";
import { layoutOf } from "./layout/registry-layout.ts";
import type { Axis, BoxPart, Fill, RenderContext } from "./render-tree.ts";
import type { LooseData } from "./values.ts";

/** A block's `data` object, as the screen JSON holds it. */
export type BlockData = LooseData;

/**
 * What a block's parent and the layout kernel ask about a block of one type, answered from its
 * decoded `data` (each member optional: a type that leaves one out gets the `Layout` default named
 * on it). A member that depends on a nested block asks `layout`, the registry's `Layout`.
 */
export interface BlockLayout {
  /**
   * Whether the block is greedy on each axis when laid out in `axis` (default: never). `flexChild`:
   * it is a direct child of a row / column.
   */
  fill?(data: BlockData, axis: Axis, flexChild: boolean, layout: Layout): Fill;
  /**
   * Its main-axis length as a non-flex child of a stack laid out on `axis`, when the data alone
   * fixes it (an exact size the CSS box keeps); `undefined` otherwise (the default).
   */
  fixedMain?(data: BlockData, axis: Axis, layout: Layout): number | undefined;
  /** Whether it has no text baseline, so a row aligned on the baseline puts it at the top (default: it has one). */
  hasNoBaseline?(data: BlockData, layout: Layout): boolean;
  /**
   * Whether it holds a `single_child_scroll`-like viewport along `dim` ("w": horizontal, "h":
   * vertical) reached only through blocks with no length of their own on that axis (default: no).
   */
  scrollsAlong?(data: BlockData, dim: "w" | "h", layout: Layout): boolean;
  /** Whether it holds a row that never shrinks (a `pin_input`) reached only through blocks with no width of their own (default: no). */
  holdsPinInput?(data: BlockData, layout: Layout): boolean;
  /** Whether a loose flex child packs to its child instead of filling its share (default: no). */
  packs?(data: BlockData, axis: Axis, layout: Layout): boolean;
  /** A flex child of a row / column: it takes a share of the main axis (default: no). */
  readonly flexChild?: boolean;
  /** It sizes itself from its child where it has no length of its own, so it is capped at its parent over a scroll or pin row (default: no). */
  readonly hugsChild?: boolean;
}

/**
 * The layout questions of the kernel, answered for any block by the strategy of its type in one
 * registry (`BlockRegistry.layout`). A block of a type without a renderer, or a renderer without
 * the matching `BlockLayout` member, gets the default; anything that is not a block never fills.
 */
export interface Layout {
  /** Whether `block` is greedy on each axis when laid out in `axis`; `flexChild`: it is a direct child of a row / column. */
  fillOf(block: unknown, axis: Axis, flexChild?: boolean): Fill;
  /** Whether `block` is greedy on the main axis of a stack laid out on `axis`, as a direct child of it. */
  mainFill(block: unknown, axis: Axis): boolean;
  /** Whether `block` is a flex child of a row / column. */
  isFlex(block: unknown): boolean;
  /** Whether `block` is a loose flex child that packs to its child. */
  packs(block: unknown, axis: Axis): boolean;
  /** The main-axis length of `block` in a stack laid out on `axis`, when its data alone fixes it. */
  fixedMain(block: unknown, axis: Axis): number | undefined;
  /** Whether `block` has no text baseline. */
  hasNoBaseline(block: unknown): boolean;
  /** Whether `block`'s subtree scrolls along `dim` through blocks with no length of their own there. */
  scrollsAlong(block: unknown, dim: "w" | "h"): boolean;
  /** Whether `block`'s subtree holds a pin row through blocks with no width of their own. */
  holdsPinInput(block: unknown): boolean;
  /** Whether a block of `type` sizes itself from its child. */
  hugs(type: string): boolean;
}

/**
 * How one block type renders (Strategy): its data, the context its parent offers and its fill in,
 * its part tree out, or `null` when it draws nothing. Nested blocks are `slot` parts; the host
 * renders each one with the slot's context. Its optional `layout` answers what a parent asks about
 * the block before drawing it.
 */
export interface BlockRenderer {
  /** The block `type` it renders, unique in a registry. */
  readonly type: string;
  /** What parents ask about a block of this type (greedy axes, fixed length, baseline...); absent, the defaults. */
  readonly layout?: BlockLayout;
  /**
   * For a block that draws nothing of its own (a `responsive`): the key under `data` of the nested
   * block drawn in its place on a screen of `size`, or `undefined` when it shows none. That block
   * takes the context this one was given, and the layout's questions are asked of it (`shownBlock`),
   * so `render` and `layout` of this renderer are not used.
   */
  standsFor?(data: BlockData, size: ResponsiveSize): string | undefined;
  /**
   * `data` is the block's data as iOS decodes it, with the slot defaults its parent gives applied;
   * `fill` is whether the block is greedy on each axis in `context` (`renderBlock` computes both);
   * `layout` is the registry's, to ask about the block's children. `renderBlock` then places the
   * part with the context (caps, tight and stretched axes, baseline, rigid), so a renderer draws the
   * block as if none of those applied.
   */
  render(data: BlockData, context: RenderContext, fill: Fill, layout: Layout): BoxPart | null;
}

/**
 * The renderers a screen is drawn with, one per block type (Registry), and the size of that screen. It is open: `with` adds a
 * renderer, such as one for a block type of your own, and returns a new registry, so a registry
 * never changes once built.
 */
export class BlockRegistry {
  readonly #renderers: ReadonlyMap<string, BlockRenderer>;
  #layout: Layout | undefined;

  /**
   * The size of the screen the registry draws for, which a `responsive` block chooses its child by.
   * The smallest size until `forSize` or `forWidth` gives another, so the same registry always draws
   * the same markup.
   */
  readonly size: ResponsiveSize;

  private constructor(renderers: ReadonlyMap<string, BlockRenderer>, size: ResponsiveSize = SMALLEST_RESPONSIVE_SIZE) {
    this.#renderers = renderers;
    this.size = size;
  }

  /** A registry holding `renderers`; two for the same type throw. */
  static of(...renderers: readonly BlockRenderer[]): BlockRegistry {
    return renderers.reduce((registry, renderer) => registry.with(renderer), new BlockRegistry(new Map()));
  }

  /** A new registry with `renderer` added; one already registered for its type throws. */
  with(renderer: BlockRenderer): BlockRegistry {
    if (this.#renderers.has(renderer.type)) throw new Error(`A renderer for block type "${renderer.type}" is already registered.`);
    return new BlockRegistry(new Map([...this.#renderers, [renderer.type, renderer]]), this.size);
  }

  /** A new registry with the same renderers that draws for a screen of `size`. */
  forSize(size: ResponsiveSize): BlockRegistry {
    return size === this.size ? this : new BlockRegistry(this.#renderers, size);
  }

  /** A new registry with the same renderers that draws for a screen `width` points wide. */
  forWidth(width: number): BlockRegistry {
    return this.forSize(responsiveSizeOf(width));
  }

  get(type: string): BlockRenderer | undefined {
    return this.#renderers.get(type);
  }

  has(type: string): boolean {
    return this.#renderers.has(type);
  }

  /** The layout questions answered by this registry's strategies, built once on first use. */
  get layout(): Layout {
    this.#layout ??= layoutOf(this);
    return this.#layout;
  }

  /** The registered types, in registration order. */
  types(): string[] {
    return [...this.#renderers.keys()];
  }
}

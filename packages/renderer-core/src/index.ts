/**
 * @fractalio/renderer-core: the framework-free half of the Fractal IO web renderer.
 *
 * Layers, inner to outer (eslint.config.js enforces the direction):
 *
 * - `src/domain`: the render tree, one BlockRenderer strategy per block type (with the BlockLayout
 *   its parent asks about) and the open BlockRegistry, whose Layout answers those questions. Pure
 *   functions of the screen JSON.
 * - `src/application`: use cases (post an action, apply a response, run listeners, the
 *   application's EventBus) and the ports they need (ActionSender, Clock, IconProvider, FontProvider).
 * - `src/adapters`: default implementations of those ports, such as a fetch-based ActionSender.
 *
 * The public API is whatever this file exports.
 */
import { BlockRegistry } from "./domain/block-renderer.ts";
import { BUILT_IN_RENDERERS } from "./domain/blocks/index.ts";

export { BlockRegistry } from "./domain/block-renderer.ts";
export type { BlockData, BlockLayout, BlockRenderer, Layout } from "./domain/block-renderer.ts";
export { renderBlock } from "./domain/render-block.ts";
export { shownBlock } from "./domain/shown-block.ts";
export type { ShownBlock } from "./domain/shown-block.ts";
export type { ResponsiveSize } from "@fractalio/spec/responsive";
export { BLUEPRINT_INK, BLUEPRINT_PAPER, blueprintPart, blueprintScreenStyle, blueprintStyle } from "./domain/blueprint.ts";
export type { PreviewAppearance } from "./domain/blueprint.ts";
export { ROOT_CONTEXT } from "./domain/render-tree.ts";
export type { ApplicationEvent, BlockEvent, EventType, FiredEvent } from "./domain/events.ts";
export * from "./domain/interaction/index.ts";
export * from "./domain/listen/index.ts";
export * from "./application/index.ts";
export * from "./adapters/index.ts";
export type {
  Axis,
  AvatarGroupSlot,
  BoxPart,
  DropdownMenuModel,
  DropdownMenuQuery,
  Fill,
  IconPart,
  ImagePart,
  ListStyle,
  PinInputMode,
  RenderContext,
  RenderPart,
  SearchInput,
  SlotDefaults,
  SlotPart,
  Style,
  TextPart,
} from "./domain/render-tree.ts";

/**
 * The renderers of all 30 built-in block types of the contract: the 29 that draw, each moved from the
 * Fractal composer behind snapshots that prove the output stayed the same, and `responsive`, which
 * stands for the child of the screen's size. It draws for the smallest size; `forWidth` gives the
 * registry of another one.
 */
export const defaultRegistry: BlockRegistry = BlockRegistry.of(...BUILT_IN_RENDERERS);

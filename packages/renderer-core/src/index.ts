/**
 * @fractalio/renderer-core: the framework-free half of the Fractal IO web renderer.
 *
 * Layers, inner to outer (eslint.config.js enforces the direction):
 *
 * - `src/domain`: the render tree, one BlockRenderer strategy per block type and the open
 *   BlockRegistry. Pure functions of the screen JSON.
 * - `src/application`: use cases (post an action, apply a response, run listeners) and the
 *   ports they need (ActionSender, Clock, IconProvider, FontProvider).
 * - `src/adapters`: default implementations of those ports, such as a fetch-based ActionSender.
 *
 * The public API is whatever this file exports.
 */
import { BlockRegistry } from "./domain/block-renderer.ts";
import { BUILT_IN_RENDERERS } from "./domain/blocks/index.ts";

export { BlockRegistry } from "./domain/block-renderer.ts";
export type { BlockData, BlockRenderer } from "./domain/block-renderer.ts";
export { renderBlock } from "./domain/render-block.ts";
export { ROOT_CONTEXT } from "./domain/render-tree.ts";
export type {
  Axis,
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
 * The renderers of the built-in block types. Block types move here from the Fractal composer one
 * by one, so this holds only the ones that have moved so far: `divider`, `spacer`, `text`, `icon`,
 * `image`, `icon_button`, `check_box`, `text_button`, `bell_toggle`, `column`, `row`, `padding`,
 * `expanded`, `flexible`, `container`, `card`, `single_child_scroll`, `grid`, `list`, `list_section`,
 * `list_row`, `search`, `text_field` and `dropdown_menu`.
 */
export const defaultRegistry: BlockRegistry = BlockRegistry.of(...BUILT_IN_RENDERERS);

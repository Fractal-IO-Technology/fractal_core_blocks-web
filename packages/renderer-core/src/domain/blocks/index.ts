import { dividerRenderer } from "./divider.ts";
import { iconRenderer } from "./icon.ts";
import { imageRenderer } from "./image.ts";
import { spacerRenderer } from "./spacer.ts";
import { textRenderer } from "./text.ts";
import type { BlockRenderer } from "../block-renderer.ts";

/** The built-in block strategies, in the order they moved from the Fractal composer. */
export const BUILT_IN_RENDERERS: readonly BlockRenderer[] = [dividerRenderer, spacerRenderer, textRenderer, iconRenderer, imageRenderer];

import { bellToggleRenderer } from "./bell-toggle.ts";
import { checkBoxRenderer } from "./check-box.ts";
import { dividerRenderer } from "./divider.ts";
import { iconButtonRenderer } from "./icon-button.ts";
import { iconRenderer } from "./icon.ts";
import { imageRenderer } from "./image.ts";
import { spacerRenderer } from "./spacer.ts";
import { textButtonRenderer } from "./text-button.ts";
import { textRenderer } from "./text.ts";
import type { BlockRenderer } from "../block-renderer.ts";

/** The built-in block strategies, in the order they moved from the Fractal composer. */
export const BUILT_IN_RENDERERS: readonly BlockRenderer[] = [dividerRenderer, spacerRenderer, textRenderer, iconRenderer, imageRenderer, iconButtonRenderer, checkBoxRenderer, textButtonRenderer, bellToggleRenderer];

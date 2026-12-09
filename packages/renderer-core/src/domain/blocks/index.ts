import { bellToggleRenderer } from "./bell-toggle.ts";
import { cardRenderer } from "./card.ts";
import { checkBoxRenderer } from "./check-box.ts";
import { containerRenderer } from "./container.ts";
import { dividerRenderer } from "./divider.ts";
import { expandedRenderer, flexibleRenderer } from "./flex.ts";
import { iconButtonRenderer } from "./icon-button.ts";
import { iconRenderer } from "./icon.ts";
import { imageRenderer } from "./image.ts";
import { paddingRenderer } from "./padding.ts";
import { spacerRenderer } from "./spacer.ts";
import { columnRenderer, rowRenderer } from "./stack.ts";
import { textButtonRenderer } from "./text-button.ts";
import { textRenderer } from "./text.ts";
import { gridRenderer } from "./grid.ts";
import { listRowRenderer } from "./list-row.ts";
import { listSectionRenderer } from "./list-section.ts";
import { listRenderer } from "./list.ts";
import { singleChildScrollRenderer } from "./scroll.ts";
import { searchRenderer } from "./search.ts";
import { textFieldRenderer } from "./text-field.ts";
import { dropdownMenuRenderer } from "./dropdown-menu.ts";
import { pinInputRenderer } from "./pin-input.ts";
import { alertBannerRenderer } from "./alert-banner.ts";
import { progressTrackRenderer } from "./progress-track.ts";
import { avatarGroupRenderer } from "./avatar-group.ts";
import { avatarRenderer } from "./avatar.ts";
import { responsiveRenderer } from "./responsive.ts";
import type { BlockRenderer } from "../block-renderer.ts";

/** The built-in block strategies, in the order they moved from the Fractal composer. */
export const BUILT_IN_RENDERERS: readonly BlockRenderer[] = [
  dividerRenderer,
  spacerRenderer,
  textRenderer,
  iconRenderer,
  imageRenderer,
  iconButtonRenderer,
  checkBoxRenderer,
  textButtonRenderer,
  bellToggleRenderer,
  columnRenderer,
  rowRenderer,
  paddingRenderer,
  expandedRenderer,
  flexibleRenderer,
  containerRenderer,
  cardRenderer,
  singleChildScrollRenderer,
  gridRenderer,
  listRenderer,
  listSectionRenderer,
  listRowRenderer,
  searchRenderer,
  textFieldRenderer,
  dropdownMenuRenderer,
  pinInputRenderer,
  alertBannerRenderer,
  progressTrackRenderer,
  avatarRenderer,
  avatarGroupRenderer,
  responsiveRenderer,
];

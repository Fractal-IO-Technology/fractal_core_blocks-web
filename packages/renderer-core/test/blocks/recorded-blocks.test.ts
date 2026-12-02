import { describe, expect, it } from "vitest";
import { defaultRegistry, renderBlock } from "../../src/index.ts";
import type { RenderContext } from "../../src/index.ts";
import card from "./recorded/card.json" with { type: "json" };
import column from "./recorded/column.json" with { type: "json" };
import container from "./recorded/container.json" with { type: "json" };
import expanded from "./recorded/expanded.json" with { type: "json" };
import flexible from "./recorded/flexible.json" with { type: "json" };
import padding from "./recorded/padding.json" with { type: "json" };
import row from "./recorded/row.json" with { type: "json" };
import bell_toggle from "./recorded/bell_toggle.json" with { type: "json" };
import check_box from "./recorded/check_box.json" with { type: "json" };
import divider from "./recorded/divider.json" with { type: "json" };
import icon_button from "./recorded/icon_button.json" with { type: "json" };
import icon from "./recorded/icon.json" with { type: "json" };
import image from "./recorded/image.json" with { type: "json" };
import spacer from "./recorded/spacer.json" with { type: "json" };
import text_button from "./recorded/text_button.json" with { type: "json" };
import text from "./recorded/text.json" with { type: "json" };
import single_child_scroll from "./recorded/single_child_scroll.json" with { type: "json" };
import grid from "./recorded/grid.json" with { type: "json" };
import list from "./recorded/list.json" with { type: "json" };
import list_section from "./recorded/list_section.json" with { type: "json" };
import list_row from "./recorded/list_row.json" with { type: "json" };
import search from "./recorded/search.json" with { type: "json" };
import text_field from "./recorded/text_field.json" with { type: "json" };
import dropdown_menu from "./recorded/dropdown_menu.json" with { type: "json" };
import pin_input from "./recorded/pin_input.json" with { type: "json" };
import alert_banner from "./recorded/alert_banner.json" with { type: "json" };
import stat_progress_track from "./recorded/stat_progress_track.json" with { type: "json" };

/**
 * The block strategies against the Fractal composer's own `renderBlock`: each `recorded/<type>.json`
 * holds a corpus of blocks of one type, each laid out in several contexts and rendered by the
 * composer at be52e31 (`@fractalio/spec` 2.3.2). It reaches what the conformance screens do not,
 * such as image tints, fits and mirroring, icon shadows, text truncation and disabled or selected controls.
 */
interface Recorded {
  readonly about: string;
  readonly cases: readonly { readonly block: unknown; readonly context: unknown; readonly out: unknown }[];
}

const RECORDED: Readonly<Record<string, Recorded>> = { divider, spacer, text, icon, image, icon_button, check_box, text_button, bell_toggle, column, row, padding, expanded, flexible, container, card, single_child_scroll, grid, list, list_section, list_row, search, text_field, dropdown_menu, pin_input, alert_banner, stat_progress_track };

describe.each(Object.entries(RECORDED))("%s rendered as the composer renders it", (type, recorded) => {
  it("is a corpus of that block type", () => {
    expect(recorded.cases.length).toBeGreaterThan(0);
    for (const { block } of recorded.cases) expect((block as { type: unknown }).type).toBe(type);
  });

  it.each(recorded.cases.map((entry, index) => ({ ...entry, name: `${String(index)} ${JSON.stringify(entry.block).slice(0, 120)} in ${JSON.stringify(entry.context)}` })))(
    "$name",
    ({ block, context, out }) => {
      expect(JSON.stringify(renderBlock(block, context as RenderContext, defaultRegistry))).toBe(JSON.stringify(out));
    },
  );
});

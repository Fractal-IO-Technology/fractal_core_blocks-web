import type { Data } from "../block-data.ts";
import type { SlotDefaults } from "../render-tree.ts";
import { cssColor } from "../style.ts";
import { obj } from "../values.ts";

/** The style fields of a `list_row`'s text default a slot `text` takes when it leaves them out (S32 D19). */
export function withSlotDefaults(type: string, data: Data, defaults: SlotDefaults): Data {
  if (type === "text") {
    const own = obj(data.style) ?? {};
    const merged: Record<string, unknown> = { ...defaults.text, ...own };
    // An own `line_height` (the iOS extra spacing) keeps its meaning: no default `height` over it.
    if (own.height === undefined && own.line_height !== undefined) delete merged.height;
    return { ...data, style: merged };
  }
  if ((type === "icon" || type === "icon_button") && defaults.icon !== undefined && cssColor(data.color) === undefined) return { ...data, color: defaults.icon };
  return data;
}

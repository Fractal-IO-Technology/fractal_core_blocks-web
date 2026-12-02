import type { Data } from "../block-data.ts";
import type { Layout } from "../block-renderer.ts";
import type { BoxPart, RenderContext, Style } from "../render-tree.ts";
import { obj, str } from "../values.ts";

/**
 * What `renderBlock` does to every block's part with the context its parent offers (caps, tight
 * and stretched axes, baseline, rigid), ported from the Fractal composer's render model (`layout.ts`).
 */

/**
 * The layout answers of a block that wraps one `child` (`padding`, `expanded`, `flexible`, and a
 * `container` / `card` with no length of its own on the axis asked): its child's, and without a child
 * no baseline, no scroll and no pin row.
 */
export const childHasNoBaseline = (data: Data, layout: Layout): boolean => data.child === undefined || layout.hasNoBaseline(data.child);
export const childScrollsAlong = (data: Data, dim: "w" | "h", layout: Layout): boolean => data.child !== undefined && layout.scrollsAlong(data.child, dim);
export const childHoldsPinInput = (data: Data, layout: Layout): boolean => data.child !== undefined && layout.holdsPinInput(data.child);

/** `max` capped at the parent's length: `100%`, or the smaller of `max` and `100%`. */
export function atMostParent(max: unknown): string {
  if (typeof max === "number") return `min(${max}px, 100%)`;
  return typeof max === "string" && max.includes("100%") ? max : "100%";
}

/**
 * A hugging block (`Layout.hugs`) between a bounded ancestor and a `single_child_scroll` along that
 * axis, or a `pin_input` (width only, S25; `Layout.scrollsAlong`, `Layout.holdsPinInput`), is capped
 * at its parent's length (`max-width` / `max-height: 100%`). Flutter passes the ancestor's maximum down, so the viewport is min(content, maximum) and a larger
 * child scrolls, and a parent of a wider pin row keeps the maximum while the row overflows; CSS sizes
 * a hugging box from its content's min-content length, which would grow every block up to the bound
 * (or past it) instead. Not on an unbounded axis (`hugW` / `hugH`, or a row / column's main axis for
 * its direct child, as Flutter `RenderFlex` lays that out unbounded). Trees without such a scroll or
 * pin are unchanged.
 */
export function cappedAtParent(part: BoxPart, block: unknown, context: RenderContext, layout: Layout): BoxPart {
  const type = str(obj(block)?.type);
  if (type === undefined || !layout.hugs(type)) return part;
  const capW =
    context.hugW !== true &&
    !(context.flexChild === true && context.axis === "h") &&
    part.style.width === undefined &&
    (layout.scrollsAlong(block, "w") || layout.holdsPinInput(block));
  const capH = context.hugH !== true && !(context.flexChild === true && context.axis === "v") && part.style.height === undefined && layout.scrollsAlong(block, "h");
  if (!capW && !capH) return part;
  return {
    ...part,
    style: {
      ...part.style,
      ...(capW ? { maxWidth: atMostParent(part.style.maxWidth) } : {}),
      ...(capH ? { maxHeight: atMostParent(part.style.maxHeight) } : {}),
    },
  };
}

/** `part` with its `flex` shorthand's shrink set to 0: it keeps its main-axis length. */
export function rigid(part: BoxPart): BoxPart {
  const flex = typeof part.style.flex === "string" ? /^(\S+) \S+ (.+)$/.exec(part.style.flex) : null;
  return { ...part, style: { ...part.style, flex: flex === null ? "0 0 auto" : `${flex[1]} 0 ${flex[2]}` } };
}

/**
 * `part` under tight constraints on the axes `context` names: it takes the parent's content
 * length there, its own size, minimum and maximum overridden (Flutter tight constraints win).
 */
export function tightened(part: BoxPart, context: RenderContext): BoxPart {
  const style: Record<string, unknown> = { ...part.style };
  const vertical = context.axis === "v";
  const main = vertical ? context.tightH === true : context.tightW === true;
  const cross = vertical ? context.tightW === true : context.tightH === true;
  const [mainSize, mainMin, mainMax] = vertical ? (["height", "minHeight", "maxHeight"] as const) : (["width", "minWidth", "maxWidth"] as const);
  const [crossSize, crossMin, crossMax] = vertical ? (["width", "minWidth", "maxWidth"] as const) : (["height", "minHeight", "maxHeight"] as const);
  if (main) {
    Reflect.deleteProperty(style, mainSize);
    Reflect.deleteProperty(style, mainMax);
    style.flex = "1 1 0px";
    style[mainMin] = 0;
  }
  if (cross) {
    Reflect.deleteProperty(style, crossMin);
    Reflect.deleteProperty(style, crossMax);
    // A row's height is often not definite in CSS (it hugs its tallest child), so `100%` would not
    // resolve; `align-self: stretch` takes the row's height either way.
    if (vertical) {
      style[crossSize] = "100%";
    } else {
      Reflect.deleteProperty(style, crossSize);
      style.alignSelf = "stretch";
    }
  }
  return { ...part, style: style as Style };
}

/**
 * `part` stretched across `context`'s axis to the parent's extent (S30 D7): its own cross length
 * (or minimum) becomes its minimum and any maximum goes, as a tight constraint from the parent wins.
 */
export function stretchedAcross(part: BoxPart, context: RenderContext): BoxPart {
  const style: Record<string, unknown> = { ...part.style };
  const [size, min, max] = context.axis === "v" ? (["width", "minWidth", "maxWidth"] as const) : (["height", "minHeight", "maxHeight"] as const);
  const own = style[size] ?? style[min];
  Reflect.deleteProperty(style, size);
  Reflect.deleteProperty(style, max);
  if (own === undefined) Reflect.deleteProperty(style, min);
  else style[min] = own;
  style.alignSelf = "stretch";
  return { ...part, style: style as Style };
}

/** The smaller of two CSS lengths (a number is px). */
export function minLength(a: unknown, b: number | string): number | string {
  if (a === undefined || a === null) return b;
  if (typeof a === "number" && typeof b === "number") return Math.min(a, b);
  const px = (value: unknown) => (typeof value === "number" ? `${value}px` : String(value));
  return `min(${px(a)}, ${px(b)})`;
}

/** `part` with `context`'s `capW` / `capH` (Flutter `BoxConstraints.enforce`): its maximum and minimum at most the cap. */
export function withCaps(part: BoxPart, context: RenderContext): BoxPart {
  const style: Record<string, unknown> = { ...part.style };
  const cap = (limit: number | string | undefined, max: string, min: string) => {
    if (limit === undefined) return;
    style[max] = minLength(style[max], limit);
    if (style[min] !== undefined && style[min] !== 0) style[min] = minLength(style[min], limit);
  };
  cap(context.capW, "maxWidth", "minWidth");
  cap(context.capH, "maxHeight", "minHeight");
  return { ...part, style: style as Style };
}

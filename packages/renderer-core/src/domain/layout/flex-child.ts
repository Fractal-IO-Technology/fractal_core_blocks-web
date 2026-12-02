import type { Data } from "../block-data.ts";
import type { Layout } from "../block-renderer.ts";
import type { BoxPart, Fill, RenderContext, Style } from "../render-tree.ts";
import { NO_FILL, flexOf } from "./fill.ts";
import { box, slot } from "./parts.ts";
import { direction, sizing, within } from "./sizing.ts";

/**
 * The box of a flex child: `expanded` (`tight`), `flexible` (`tight` when `fit: tight`) and `spacer`
 * (an `expanded` without a child), ported from the Fractal composer's render model (`renderFlex`).
 * Outside a bounded row / column it is transparent (Flutter `ParentDataWidget`): it takes its
 * child's fill. Inside one it takes its flex share of the main axis (`flex`, default 1), or packs
 * to its child when the stack gives a `flexShare` / `flexPacked` plan.
 */
export function flexChildBox(data: Data, context: RenderContext, fill: Fill, tight: boolean, layout: Layout): BoxPart {
  const { axis } = context;
  const vertical = axis === "v";
  const lineUp: Style = { display: "flex", flexDirection: direction(axis), alignItems: "flex-start", justifyContent: "flex-start" };
  const child = (extra: Omit<RenderContext, "axis">) => (data.child === undefined ? [] : [slot("child", within(context, axis, extra))]);
  const bounded = context.flexChild === true && (vertical ? context.hugH !== true : context.hugW !== true);
  if (!bounded) {
    const childFill = data.child === undefined ? NO_FILL : layout.fillOf(data.child, axis);
    return box(
      { ...sizing(childFill, context), ...lineUp },
      child({
        ...(context.tightW === true ? { tightW: true } : {}),
        ...(context.tightH === true ? { tightH: true } : {}),
      }),
    );
  }
  // iOS proposes the stack's bounded cross size to a flex child, so it is at most that size.
  const crossBounded = vertical ? context.hugW !== true : context.hugH !== true;
  // In a row the single child stretches to that clamped height (a one-item flex line is the child's own
  // height otherwise), so a child taller than the row is limited to it.
  const minMain: Style = {
    ...(vertical ? { minHeight: 0 } : { minWidth: 0 }),
    ...(crossBounded ? (vertical ? { maxWidth: "100%" } : { maxHeight: "100%", alignItems: "stretch" }) : {}),
  };
  // `alignment: stretch` on the stack forces the cross axis too (Flutter tightens it for flex children).
  const crossTight = vertical ? (context.tightW === true ? { tightW: true } : {}) : context.tightH === true ? { tightH: true } : {};
  const forced = child({ ...(tight ? (vertical ? { tightH: true } : { tightW: true }) : {}), ...crossTight });
  const share = context.flexShare;
  const packing = !tight && (data.child === undefined || !layout.mainFill(data.child, axis));
  if (context.flexPacked === true || (share !== undefined && packing)) {
    const most: Style = share === undefined ? {} : vertical ? { maxHeight: share } : { maxWidth: share };
    return box({ ...sizing(fill, context), flex: "0 1 auto", ...most, ...lineUp, ...minMain }, forced);
  }
  const basis = share === undefined ? `${flexOf(data)} 1 0px` : `0 0 ${share}`;
  return box({ ...sizing(fill, context), flex: basis, ...lineUp, ...minMain }, forced);
}

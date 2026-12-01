import { expect } from "vitest";
import { ROOT_CONTEXT, defaultRegistry, renderBlock } from "../../src/index.ts";
import type { BoxPart, RenderContext, RenderPart } from "../../src/index.ts";

/** The part `defaultRegistry` renders for a block of `type` with `data` in `context`; throws when it renders nothing. */
export const render = (type: string, data: Record<string, unknown> = {}, context: RenderContext = ROOT_CONTEXT): BoxPart => {
  const part = renderBlock({ type, data }, context, defaultRegistry);
  if (part === null) throw new Error(`${type} rendered nothing`);
  return part;
};

/** The single child of `part`. */
export const only = (part: BoxPart): RenderPart => {
  expect(part.children).toHaveLength(1);
  return part.children[0] as RenderPart;
};

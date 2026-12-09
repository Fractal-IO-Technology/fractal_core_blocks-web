import { responsiveChildOf } from "@fractalio/spec/responsive";
import type { BlockRenderer } from "../block-renderer.ts";

/**
 * Contract 2.7 `responsive`: it draws nothing of its own. It stands for the child declared for the
 * size of the screen, or for the nearest smaller size that has one (`responsiveChildOf`, the spec's
 * rule), so that child is drawn in its place and its parent lays it out as if the `responsive` were
 * not there. The size is the registry's (`BlockRegistry.forWidth`); without a child for it, nothing
 * is drawn.
 */
export const responsiveRenderer: BlockRenderer = {
  type: "responsive",
  standsFor: (data, size) => responsiveChildOf(data, size),
  // Never reached while `standsFor` answers: the block it stands for is rendered instead.
  render: () => null,
};

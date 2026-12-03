import type { BoxPart, RenderPart, Style } from "./render-tree.ts";

/**
 * Blueprint appearance: the same render tree with only its structure drawn. Every key that sizes or
 * places a block is kept, so the blueprint lines up with the rendered screen; paint (fills,
 * gradients, pictures as such, shadows, colors) is dropped and text and glyphs take the blueprint
 * ink. Ported from the Fractal composer's `blueprint.ts`.
 */

/** How a screen is drawn: as rendered, or as its blueprint. */
export type PreviewAppearance = "render" | "blueprint";

export const BLUEPRINT_INK = "#BFD9FF";
export const BLUEPRINT_PAPER = "#0B2545";

/** The faint ink fill a painted surface (track, fill, divider, cell, spinner) keeps in a blueprint. */
const SURFACE_INK = "rgba(191, 217, 255, 0.12)";

/** Style keys that only paint; none of them changes a block's size or position. */
const PAINT_KEYS = [
  "backgroundColor",
  "backgroundImage",
  "backgroundSize",
  "backgroundPosition",
  "backgroundRepeat",
  "backgroundBlendMode",
  "mixBlendMode",
  "isolation",
  "boxShadow",
  "color",
  "textShadow",
  "opacity",
  "border",
  "borderTopColor",
] as const satisfies readonly (keyof Style)[];

/** `style` without its paint keys. */
export function blueprintStyle(style: Style): Style {
  const kept: Style = { ...style };
  for (const key of PAINT_KEYS) Reflect.deleteProperty(kept, key);
  return kept;
}

/** `part` drawn as a blueprint: the same tree, the same slots, the same layout keys. */
export function blueprintPart<T extends RenderPart>(part: T): T;
export function blueprintPart(part: RenderPart): RenderPart {
  switch (part.kind) {
    case "box":
      return blueprintBox(part);
    case "text":
      return {
        ...part,
        style: { ...blueprintStyle(part.style), color: BLUEPRINT_INK },
        runs: part.runs.map((run) => (run.style === undefined ? run : { ...run, style: blueprintStyle(run.style) })),
      };
    case "image": {
      // The picture stays as a faint ghost (it never sizes its block); a repeated one keeps its background.
      const ghost: Style = { ...blueprintStyle(part.style), opacity: 0.15, filter: "grayscale(1)" };
      const tiles: Style =
        part.background === true
          ? {
              backgroundImage: part.style.backgroundImage,
              backgroundSize: part.style.backgroundSize,
              backgroundPosition: part.style.backgroundPosition,
              backgroundRepeat: part.style.backgroundRepeat,
            }
          : {};
      return { ...part, style: { ...ghost, ...tiles } };
    }
    case "icon": {
      const { fill: _fill, ...glyph } = part;
      void _fill;
      return { ...glyph, color: BLUEPRINT_INK };
    }
    case "slot":
      return part;
  }
}

function blueprintBox(part: BoxPart): BoxPart {
  const painted = part.style.backgroundColor !== undefined || part.style.backgroundImage !== undefined || part.style.border !== undefined;
  return {
    ...part,
    // A painted surface stays visible as a faint ink fill.
    style: painted ? { ...blueprintStyle(part.style), backgroundColor: SURFACE_INK } : blueprintStyle(part.style),
    // An icon's shadow layers and an image's color layers are paint only. A state layer keeps its
    // box, unpainted and no longer shown on press.
    children: part.children
      .filter((child) => !(child.kind === "box" && (child.glyphShadow === true || child.imageTint === true)))
      .map((child) => (child.kind === "box" && child.stateLayer === true ? { kind: "box" as const, style: blueprintStyle(child.style), children: [] } : blueprintPart(child))),
  };
}

/** The phone screen of a blueprint: blueprint paper with an 8 pt grid. */
export function blueprintScreenStyle(screen: Style): Style {
  return {
    ...screen,
    backgroundColor: BLUEPRINT_PAPER,
    backgroundImage: "linear-gradient(rgba(191, 217, 255, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(191, 217, 255, 0.07) 1px, transparent 1px)",
    backgroundSize: "8px 8px",
    color: BLUEPRINT_INK,
  };
}

/**
 * The web's measured layout as a layout file of the spec (`conformance/1.0/layout/README.md`): the
 * shape `compareLayout` reads and the cross-platform report takes from `layout/measured/web/`.
 */
import { roundFrame } from "@fractalio/spec/layout";
import type { LayoutDocument } from "@fractalio/spec/layout";
import type { MeasuredFrames } from "./page.ts";

export function layoutDocument(screen: string, device: { readonly width: number; readonly height: number }, frames: MeasuredFrames): LayoutDocument {
  return {
    fractal: "1.0",
    screen,
    renderer: "web",
    device: { width: device.width, height: device.height, colorScheme: "light" },
    frames: Object.fromEntries(Object.entries(frames).map(([path, frame]) => [path, roundFrame({ ...frame })])),
  };
}

/** The file's text as the goldens are written: one frame per line, in document order. */
export function formatLayoutDocument(document: LayoutDocument): string {
  const frames = Object.entries(document.frames).map(
    ([path, frame]) =>
      `    ${JSON.stringify(path)}: { "type": ${JSON.stringify(frame.type)}, "x": ${frame.x}, "y": ${frame.y}, "width": ${frame.width}, "height": ${frame.height} }`,
  );
  return [
    "{",
    `  "fractal": ${JSON.stringify(document.fractal)},`,
    `  "screen": ${JSON.stringify(document.screen)},`,
    `  "renderer": ${JSON.stringify(document.renderer)},`,
    `  "device": { "width": ${document.device.width}, "height": ${document.device.height}, "colorScheme": ${JSON.stringify(document.device.colorScheme)} },`,
    `  "frames": {`,
    frames.join(",\n"),
    "  }",
    "}",
    "",
  ].join("\n");
}

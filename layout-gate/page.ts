/**
 * The page the layout gate measures: every screen drawn by `@fractalio/react`'s `FractalScreen` as a
 * host draws it (static markup, the screen's frame style, `FRACTAL_STYLES`), and the browser-side
 * script that reads each block's frame.
 */
import { createElement } from "react";
import type { CSSProperties } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FRACTAL_STYLES, FractalScreen } from "@fractalio/react";
import type { RenderBlockFrame } from "@fractalio/react";

/** The reference device of the layout goldens (`conformance/1.0/layout/README.md`). */
export const DEVICE = { width: 390, height: 844 } as const;

/** A block's frame in points, relative to its screen's top-left corner. */
export interface MeasuredFrame {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Frames by block path (`root`, `child.children.0`, ...). */
export type MeasuredFrames = Readonly<Record<string, MeasuredFrame>>;

export interface PageScreen {
  /** The screen's file name, such as `alert.json`. */
  readonly name: string;
  /** The screen's root block JSON (the conformance screen's `data`). */
  readonly root: unknown;
}

/**
 * The device canvas a host draws a screen in: the composer's `screenStyle` (fractal-composer
 * `src/lib/ios-blocks/render/layout.ts`), whose measurements are the web column of the spec's report.
 */
export const SCREEN_STYLE: CSSProperties = {
  width: DEVICE.width,
  height: DEVICE.height,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
  backgroundColor: "#FFFFFF",
  color: "#000000",
  fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif',
  fontSize: 17,
  lineHeight: "normal",
  textAlign: "start",
};

/** The default frame, marked with the block's path and type so the browser can find and measure it. */
export const measuringFrame: RenderBlockFrame = (info, children) =>
  createElement("div", { ...info.props, "data-block-key": info.key, "data-block-type": info.type }, children);

/** One screen's markup inside its device canvas. */
export function screenMarkup(screen: PageScreen): string {
  return renderToStaticMarkup(
    createElement(
      "section",
      { "data-fio-screen": screen.name, style: { ...SCREEN_STYLE, marginBottom: 16 } },
      createElement(FractalScreen, { block: screen.root, renderBlockFrame: measuringFrame }),
    ),
  );
}

/** The whole page: every screen, one under the other, with no host stylesheet but `FRACTAL_STYLES`. */
export function screensPage(screens: readonly PageScreen[]): string {
  const body = screens.map(screenMarkup).join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><style>body { margin: 0; }\n${FRACTAL_STYLES}</style></head><body>${body}</body></html>`;
}

/**
 * Runs in the browser after the fonts load: every `[data-block-key]` border box, relative to its
 * screen, by screen name. Self-contained, because Playwright sends it to the page as source.
 */
export async function measureScreensInBrowser(): Promise<Record<string, Record<string, MeasuredFrame>>> {
  await document.fonts.ready;
  const result: Record<string, Record<string, MeasuredFrame>> = {};
  for (const screen of document.querySelectorAll<HTMLElement>("[data-fio-screen]")) {
    const origin = screen.getBoundingClientRect();
    const frames: Record<string, MeasuredFrame> = {};
    for (const element of screen.querySelectorAll<HTMLElement>("[data-block-key]")) {
      const rect = element.getBoundingClientRect();
      frames[element.dataset["blockKey"] ?? ""] = {
        type: element.dataset["blockType"] ?? "",
        x: rect.left - origin.left,
        y: rect.top - origin.top,
        width: rect.width,
        height: rect.height,
      };
    }
    result[screen.dataset["fioScreen"] ?? ""] = frames;
  }
  return result;
}

/**
 * Drops the frames of a `search` bar's slot blocks (`leading`, `trailing.<n>`): `FractalScreen` draws
 * and frames them, but no platform's layout recorder walks search slots (the goldens record the bar
 * only). Every other frame stays, so a block drawn where the goldens have none is reported as extra.
 * The rule of fractal-composer `scripts/check-layout-conformance.ts` `withoutSearchSlots`.
 */
export function withoutSearchSlots(frames: MeasuredFrames): MeasuredFrames {
  return Object.fromEntries(
    Object.entries(frames).filter(([path]) => {
      const slot = /^(?:(.*)\.)?(?:leading|trailing\.\d+)$/.exec(path);
      return slot === null || frames[slot[1] ?? "root"]?.type !== "search";
    }),
  );
}

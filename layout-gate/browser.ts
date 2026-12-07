/**
 * Lays the page out in Chromium through Playwright and returns every screen's block frames. The only
 * file of the gate that starts a browser.
 */
import { chromium } from "playwright";
import { measureScreensInBrowser } from "./page.ts";
import type { MeasuredFrames } from "./page.ts";

export interface BrowserOptions {
  /** A Chrome or Chromium binary to use instead of Playwright's own Chromium (`CHROME_PATH`). */
  readonly executablePath?: string | undefined;
}

export async function measurePage(html: string, options: BrowserOptions = {}): Promise<Record<string, MeasuredFrames>> {
  const browser = await chromium.launch({ executablePath: options.executablePath });
  try {
    // Wider than the device: every screen is its own 390 x 844 canvas, stacked down the page, and a
    // page scrollbar must never take width from them.
    const page = await browser.newPage({ viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "load" });
    return await page.evaluate(measureScreensInBrowser);
  } finally {
    await browser.close();
  }
}

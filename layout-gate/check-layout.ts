/**
 * The layout gate (odd/tasks/react-renderer.md, T7, S9). Draws every sample screen and layout probe of
 * the installed `@fractalio/spec` conformance suite with `@fractalio/react` (built: run `npm run build`
 * first), lays them out in Chromium at 390 x 844, compares each block's frame with the iOS goldens,
 * and fails when the layout is worse than the committed baseline of this platform.
 *
 *   node layout-gate/check-layout.ts                    # gate against layout-gate/baseline/<platform>.json
 *   node layout-gate/check-layout.ts --update-baseline  # write the baseline from this run
 *
 * Environment:
 * - `CHROME_PATH`: a Chrome or Chromium binary to use instead of Playwright's own Chromium
 *   (`npx playwright install chromium`).
 * - `FIO_LAYOUT_OUT`: a directory to write the measured layout files to, in the goldens' format (the
 *   input of the spec's cross-platform report), and `baseline-<platform>.json`, the baseline this run
 *   would write.
 *
 * Baselines are per platform because text is laid out with the machine's fonts: `-apple-system` is SF
 * on macOS, as on iOS; a Linux runner falls back to another font and text frames move further apart.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { compareLayout } from "@fractalio/spec/layout";
import type { LayoutDocument, LayoutTolerance } from "@fractalio/spec/layout";
import { measurePage } from "./browser.ts";
import { baselineOf, describeVerdict, formatBaseline, judge, parseBaseline } from "./gate.ts";
import type { ScreenScore } from "./gate.ts";
import { formatLayoutDocument, layoutDocument } from "./layout-file.ts";
import { DEVICE, screensPage, withoutSearchSlots } from "./page.ts";
import type { MeasuredFrames } from "./page.ts";

const specRoot = dirname(createRequire(import.meta.url).resolve("@fractalio/spec/package.json"));
const suite = join(specRoot, "conformance", "1.0");
const baselineFile = join(import.meta.dirname, "baseline", `${process.platform}.json`);

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

/** The sample screens, then the layout probes, each in name order. */
function screenFiles(): string[] {
  return [join(suite, "screens"), join(suite, "layout", "probes")].flatMap((dir) =>
    readdirSync(dir)
      .filter((file) => file.endsWith(".json"))
      .sort()
      .map((file) => join(dir, file)),
  );
}

async function main(): Promise<void> {
  const update = process.argv.includes("--update-baseline");
  const files = screenFiles();
  const screens = files.map((file) => ({ name: file.slice(file.lastIndexOf("/") + 1), document: readJson(file) as { data: unknown } }));
  const measured = await measurePage(
    screensPage(screens.map((screen) => ({ name: screen.name, root: screen.document.data }))),
    { executablePath: process.env["CHROME_PATH"] },
  );
  const tolerance = readJson(join(suite, "layout", "tolerance.json")) as LayoutTolerance;
  const outDir = process.env["FIO_LAYOUT_OUT"];
  if (outDir) mkdirSync(outDir, { recursive: true });

  const scores: ScreenScore[] = [];
  for (const screen of screens) {
    const frames: MeasuredFrames = withoutSearchSlots(measured[screen.name] ?? {});
    const document = layoutDocument(screen.name, DEVICE, frames);
    if (outDir) writeFileSync(join(outDir, screen.name), formatLayoutDocument(document));
    const goldenFile = join(suite, "layout", screen.name);
    if (!existsSync(goldenFile)) throw new Error(`no layout golden for ${screen.name} at ${goldenFile}`);
    const golden = readJson(goldenFile) as LayoutDocument;
    const differences = compareLayout(golden, document, tolerance).length;
    const blocks = Object.keys(golden.frames).length;
    scores.push({ screen: screen.name, blocks, differences });
    console.log(`${differences === 0 ? "match" : `${differences}/${blocks}`.padStart(7)}  ${screen.name}`);
  }
  const matching = scores.filter((score) => score.differences === 0).length;
  console.log(`${matching}/${scores.length} screens match the iOS goldens on ${process.platform}`);

  // The baseline this run would write, next to the measured layout, so a platform's first baseline
  // can be taken from a CI artifact.
  if (outDir) writeFileSync(join(outDir, `baseline-${process.platform}.json`), formatBaseline(baselineOf(scores)));
  if (update) {
    mkdirSync(dirname(baselineFile), { recursive: true });
    writeFileSync(baselineFile, formatBaseline(baselineOf(scores)));
    console.log(`Wrote ${baselineFile}.`);
    return;
  }
  const baseline = existsSync(baselineFile) ? parseBaseline(readJson(baselineFile)) : {};
  const verdict = judge(baseline, scores);
  for (const line of describeVerdict(verdict, `layout-gate/baseline/${process.platform}.json`)) console.log(line);
  process.exitCode = verdict.passed ? 0 : 1;
}

await main();

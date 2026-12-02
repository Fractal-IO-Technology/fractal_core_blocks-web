import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { FRACTAL_STYLES } from "@fractalio/react";
import type { LayoutDocument } from "@fractalio/spec/layout";
import { describe, expect, it } from "vitest";
import { formatLayoutDocument, layoutDocument } from "../layout-file.ts";
import { DEVICE, screenMarkup, screensPage, withoutSearchSlots } from "../page.ts";

const suite = join(dirname(createRequire(import.meta.url).resolve("@fractalio/spec/package.json")), "conformance", "1.0");
const screens = [join(suite, "screens"), join(suite, "layout", "probes")].flatMap((dir) =>
  readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => ({ name: file, document: JSON.parse(readFileSync(join(dir, file), "utf8")) as { data: unknown } })),
);

const marks = (markup: string): Map<string, string> =>
  new Map([...markup.matchAll(/<div\b[^>]*?\bdata-block-key="([^"]*)"[^>]*?\bdata-block-type="([^"]*)"/g)].map((match) => [match[1] ?? "", match[2] ?? ""]));

describe("screenMarkup", () => {
  it.each(screens.map((screen) => [screen.name, screen] as const))("marks every block the goldens record in %s with its path and type", (_, screen) => {
    const golden = JSON.parse(readFileSync(join(suite, "layout", screen.name), "utf8")) as LayoutDocument;
    const drawn = marks(screenMarkup({ name: screen.name, root: screen.document.data }));

    for (const [path, frame] of Object.entries(golden.frames)) expect(drawn.get(path), path).toBe(frame.type);
  });

  it("draws the screen in a device canvas named after its file", () => {
    const markup = screenMarkup({ name: "x.json", root: { type: "spacer", data: {} } });

    expect(markup).toMatch(/^<section data-fio-screen="x.json" style="width:390px;height:844px;display:flex;/);
  });
});

describe("screensPage", () => {
  it("holds every screen once and FRACTAL_STYLES, and no other stylesheet", () => {
    const page = screensPage([
      { name: "a.json", root: { type: "spacer", data: {} } },
      { name: "b.json", root: { type: "spacer", data: {} } },
    ]);

    expect(page.match(/data-fio-screen=/g)).toHaveLength(2);
    expect(page).toContain(FRACTAL_STYLES);
    expect(page.match(/<style>/g)).toHaveLength(1);
  });
});

describe("withoutSearchSlots", () => {
  const frame = (type: string) => ({ type, x: 0, y: 0, width: 1, height: 1 });
  const framesOf = (markup: string) => Object.fromEntries([...marks(markup)].map(([path, type]) => [path, frame(type)]));

  it("leaves exactly the blocks the golden records on the search probe, whose bars have slots", () => {
    const screen = screens.find((entry) => entry.name === "probe-search-flutter.json");
    const golden = JSON.parse(readFileSync(join(suite, "layout", "probe-search-flutter.json"), "utf8")) as LayoutDocument;
    const drawn = framesOf(screenMarkup({ name: "probe-search-flutter.json", root: screen?.document.data }));

    expect(Object.keys(drawn).some((path) => path.endsWith(".leading"))).toBe(true);
    expect(Object.keys(withoutSearchSlots(drawn)).sort()).toEqual(Object.keys(golden.frames).sort());
  });

  it("drops leading and trailing slots of a search bar, the root bar included", () => {
    const kept = withoutSearchSlots({ root: frame("search"), leading: frame("icon"), "trailing.0": frame("icon_button"), "trailing.1": frame("icon_button") });

    expect(Object.keys(kept)).toEqual(["root"]);
  });

  it("keeps a block named like a slot under any other parent, and blocks the goldens do not have", () => {
    const frames = { root: frame("alert_banner"), leading: frame("icon"), "child.trailing.0": frame("text") };

    expect(withoutSearchSlots(frames)).toEqual(frames);
  });
});

describe("layout files", () => {
  const document = layoutDocument("a.json", DEVICE, { root: { type: "column", x: 0.004, y: 10.126, width: 390, height: 844 } });

  it("are web layout documents of the reference device, frames rounded to 0.01pt", () => {
    expect(document).toEqual({
      fractal: "1.0",
      screen: "a.json",
      renderer: "web",
      device: { width: 390, height: 844, colorScheme: "light" },
      frames: { root: { type: "column", x: 0, y: 10.13, width: 390, height: 844 } },
    });
  });

  it("are written one frame per line and read back as the same document", () => {
    const text = formatLayoutDocument(document);

    expect(text).toContain('    "root": { "type": "column", "x": 0, "y": 10.13, "width": 390, "height": 844 }\n');
    expect(JSON.parse(text)).toEqual(document);
  });
});

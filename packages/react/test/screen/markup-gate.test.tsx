/// <reference types="node" />
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FractalScreen } from "../../src/index.ts";
import { firstDifference, normalizeRecorded, normalizeRendered, recordedMarkup } from "./markup-gate.ts";

/**
 * The `@fractalio/spec` the markup stands for. Recorded against 2.5.0 (fractal-composer 5614d31);
 * 2.6.0 and 2.7.0 changed no screen or probe of the suite, so the recordings were kept.
 */
const MARKUP_SPEC = "2.7.0";

const spec = join(import.meta.dirname, "..", "..", "..", "..", "node_modules", "@fractalio", "spec");
const suite = join(spec, "conformance", "1.0");
const fixtures = join(import.meta.dirname, "markup");

const screens = [join(suite, "screens"), join(suite, "layout", "probes")].flatMap((dir) =>
  readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => ({ name: file.slice(0, -".json".length), file: join(dir, file) })),
);

const rootOf = (file: string): unknown => (JSON.parse(readFileSync(file, "utf8")) as { data: unknown }).data;

describe("markup gate", () => {
  it(`was recorded against @fractalio/spec ${MARKUP_SPEC}`, () => {
    const { version } = JSON.parse(readFileSync(join(spec, "package.json"), "utf8")) as { version: string };
    expect(version, "re-record the markup with the composer's Wireframe for the new spec before bumping it").toBe(MARKUP_SPEC);
  });

  it("covers every screen and probe of the suite, and no other", () => {
    const recorded = readdirSync(fixtures).filter((file) => file.endsWith(".json.gz")).map((file) => file.slice(0, -".json.gz".length));
    expect(recorded.sort()).toEqual(screens.map((screen) => screen.name).sort());
    expect(screens).toHaveLength(49);
  });

  it.each(screens)("$name: FractalScreen draws what Wireframe draws", ({ name, file }) => {
    const { render } = recordedMarkup(join(fixtures, `${name}.json.gz`));
    const actual = normalizeRendered(renderToStaticMarkup(<FractalScreen block={rootOf(file)} />));
    expect(firstDifference(normalizeRecorded(render), actual)).toBeUndefined();
  });

  it.each(screens)("$name: FractalScreen draws the blueprint Wireframe draws", ({ name, file }) => {
    const { blueprint } = recordedMarkup(join(fixtures, `${name}.json.gz`));
    const actual = normalizeRendered(renderToStaticMarkup(<FractalScreen block={rootOf(file)} appearance="blueprint" />));
    expect(firstDifference(normalizeRecorded(blueprint), actual)).toBeUndefined();
  });
});

describe("the markup normalization", () => {
  it("drops editor attributes, maps Tailwind state classes to data-fio attributes and sorts attributes", () => {
    const recorded =
      '<div data-block-key="root" data-block-type="row" style="a:b" class="group/press relative outline outline-1 -outline-offset-1 outline-[#BFD9FF]/35" title="row">' +
      '<div style="opacity:0" class="group-active/press:opacity-100!"></div><div class="group-hover/bar:opacity-100!"></div>' +
      '<input data-menu-query="" value="x"/><svg class="lucide lucide-x"></svg><span class=""></span></div>';
    expect(normalizeRecorded(recorded)).toBe(
      '<div data-fio-blueprint="" data-fio-press="" style="a:b" title="row">' +
        '<div data-fio-state-layer="" style="opacity:0"></div><div data-fio-bar-layer="hovered"></div>' +
        '<input data-fio-menu-query="" value="x"/><svg class="lucide lucide-x"></svg><span></span></div>',
    );
  });

  it("keeps a class it does not know, so it fails the comparison", () => {
    expect(normalizeRecorded('<div class="cursor-pointer group/bar"></div>')).toBe('<div class="cursor-pointer" data-fio-bar=""></div>');
  });

  it("reports where two markups differ", () => {
    expect(firstDifference("<a></a>", "<a></a>")).toBeUndefined();
    expect(firstDifference('<a title="x"></a>', '<a title="y"></a>')).toMatch(/^at 10:/);
  });
});

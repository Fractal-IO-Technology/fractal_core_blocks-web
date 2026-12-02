/// <reference types="node" />
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FractalScreen } from "../../src/index.ts";
import { firstDifference, normalizeRecorded, normalizeRendered, recordedMarkup } from "./markup-gate.ts";

/** The `@fractalio/spec` the markup was recorded against (fractal-composer be52e31). */
const MARKUP_SPEC = "2.3.2";
/**
 * The spec versions this markup stays valid for. Between 2.3.2 and 2.4.0 `conformance/1.0/screens/`
 * and `conformance/1.0/layout/` are byte-identical and blocks only gain the `listens` key, which no
 * renderer draws, so 2.4.0 needs no re-recording.
 */
const MARKUP_SPEC_COMPATIBLE: readonly string[] = [MARKUP_SPEC, "2.4.0"];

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
    expect(version, "re-record the markup with the composer's Wireframe for the new spec before bumping it").toBeOneOf(MARKUP_SPEC_COMPATIBLE);
  });

  it("covers every screen and probe of the suite, and no other", () => {
    const recorded = readdirSync(fixtures).filter((file) => file.endsWith(".json.gz")).map((file) => file.slice(0, -".json.gz".length));
    expect(recorded.sort()).toEqual(screens.map((screen) => screen.name).sort());
    expect(screens).toHaveLength(48);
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

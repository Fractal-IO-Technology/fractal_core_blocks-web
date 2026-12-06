/// <reference types="node" />
/**
 * The markup gate (odd/tasks/react-renderer.md, T4.2, S6): `FractalScreen` must draw what the Fractal
 * composer's `Wireframe` draws for the same screen, in both appearances.
 *
 * `markup/<screen>.json.gz` holds, for every screen and layout probe of the `@fractalio/spec` 2.5.0
 * conformance suite, `{ render, blueprint }`: the composer's
 * `renderToStaticMarkup(<Wireframe block={root} showTags={false} />)` (with `appearance="blueprint"`
 * for the second), recorded at fractal-composer 5614d31 from its
 * `LegacyWireframe` (the `Wireframe` of be52e31, before it drew with this package). `showTags={false}` leaves out the blueprint
 * type labels, an editor overlay that is not part of the screen.
 *
 * Both markups are normalized before they are compared, and only in these ways:
 *
 * 1. Editor-only attributes are dropped from the recorded markup: `data-block-key` and
 *    `data-block-type` (the editor's selection and drop targets).
 * 2. The recorded markup's Tailwind classes become the `data-fio-*` attributes `FRACTAL_STYLES` styles:
 *    `group/press` → `data-fio-press`, `group-active/press:opacity-100!` → `data-fio-state-layer`,
 *    `group/bar` → `data-fio-bar`, `group-active/bar:opacity-100!` → `data-fio-bar-layer="pressed"`,
 *    `group-hover/bar:opacity-100!` → `data-fio-bar-layer="hovered"`, and the blueprint frame's
 *    `relative outline outline-1 -outline-offset-1 outline-[#BFD9FF]/35` → `data-fio-blueprint`.
 *    Any other class (a Lucide glyph's) stays; an empty `class` is dropped.
 * 3. The dropdown field's `data-menu-query` (the popover's hook) becomes `data-fio-menu-query`.
 * 4. Each tag's attributes are sorted by name on both sides, since their order means nothing.
 *
 * Every other difference fails.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

export interface RecordedMarkup {
  readonly render: string;
  readonly blueprint: string;
}

export function recordedMarkup(file: string): RecordedMarkup {
  return JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")) as RecordedMarkup;
}

const EDITOR_ONLY = new Set(["data-block-key", "data-block-type"]);

const CLASS_ATTRIBUTES: Readonly<Record<string, readonly [string, string]>> = {
  "group/press": ["data-fio-press", ""],
  "group-active/press:opacity-100!": ["data-fio-state-layer", ""],
  "group/bar": ["data-fio-bar", ""],
  "group-active/bar:opacity-100!": ["data-fio-bar-layer", "pressed"],
  "group-hover/bar:opacity-100!": ["data-fio-bar-layer", "hovered"],
};

const BLUEPRINT_FRAME = ["relative", "outline", "outline-1", "-outline-offset-1", "outline-[#BFD9FF]/35"];

type Attribute = readonly [name: string, value: string | undefined];

const START_TAG = /<([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:="[^"]*")?)*)\s*(\/?)>/g;
const ATTRIBUTE = /\s+([^\s"'>/=]+)(?:="([^"]*)")?/g;

/** The Wireframe markup in `FractalScreen` terms (steps 1 to 4 above). */
export function normalizeRecorded(markup: string): string {
  return rewriteTags(markup, (attributes) => attributes.flatMap(recordedAttribute));
}

/** `FractalScreen` markup with each tag's attributes sorted (step 4 above). */
export function normalizeRendered(markup: string): string {
  return rewriteTags(markup, (attributes) => attributes);
}

function recordedAttribute([name, value]: Attribute): Attribute[] {
  if (EDITOR_ONLY.has(name)) return [];
  if (name === "data-menu-query") return [["data-fio-menu-query", value]];
  if (name !== "class" || value === undefined) return [[name, value]];
  let tokens = value.split(/\s+/).filter((token) => token !== "");
  const mapped: Attribute[] = [];
  if (BLUEPRINT_FRAME.every((token) => tokens.includes(token))) {
    tokens = tokens.filter((token) => !BLUEPRINT_FRAME.includes(token));
    mapped.push(["data-fio-blueprint", ""]);
  }
  const kept = tokens.filter((token) => {
    const attribute = CLASS_ATTRIBUTES[token];
    if (attribute !== undefined) mapped.push(attribute);
    return attribute === undefined;
  });
  return kept.length === 0 ? mapped : [...mapped, ["class", kept.join(" ")]];
}

function rewriteTags(markup: string, rewrite: (attributes: Attribute[]) => readonly Attribute[]): string {
  return markup.replace(START_TAG, (_tag, name: string, list: string, selfClosing: string) => {
    const attributes = [...list.matchAll(ATTRIBUTE)].map((match): Attribute => [match[1] ?? "", match[2]]);
    const sorted = [...rewrite(attributes)].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const text = sorted.map(([attribute, value]) => (value === undefined ? ` ${attribute}` : ` ${attribute}="${value}"`)).join("");
    return `<${name}${text}${selfClosing}>`;
  });
}

/** Where two normalized markups first differ, with some context, or `undefined` when they are equal. */
export function firstDifference(expected: string, actual: string): string | undefined {
  if (expected === actual) return undefined;
  let index = 0;
  while (index < expected.length && expected[index] === actual[index]) index += 1;
  const from = Math.max(0, index - 120);
  return `at ${index}:\n  expected …${expected.slice(from, index + 120)}\n  actual   …${actual.slice(from, index + 120)}`;
}

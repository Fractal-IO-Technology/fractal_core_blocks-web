/// <reference types="node" />
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const SRC = join(import.meta.dirname, "..", "..", "src");
const HOOKS = /\buse(State|Effect|LayoutEffect|Ref|Memo|Callback|Reducer|Context|Id|SyncExternalStore|Transition|DeferredValue|ImperativeHandle|InsertionEffect)\b/;

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? sources(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : []));

describe("@fractalio/react under React Server Components", () => {
  it("marks every module that calls a hook as a client module, so a Server Components host can render FractalScreen", () => {
    const hooked = sources(SRC).filter((file) => HOOKS.test(readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));
    expect(hooked.length).toBeGreaterThan(0);
    const unmarked = hooked.filter((file) => !/^\s*(["'])use client\1;?/.test(readFileSync(file, "utf8")));
    expect(unmarked.map((file) => file.slice(SRC.length + 1))).toEqual([]);
  });

  it("draws the image and the avatar blocks without calling a hook outside a client module (the React Server Components build of react has none)", async () => {
    vi.resetModules();
    vi.doMock("react", async (importOriginal) => {
      const actual = await importOriginal<typeof import("react")>();
      const missing = (name: string) => () => {
        throw new TypeError(`${name} is not a function`);
      };
      return { ...actual, useState: missing("useState"), useEffect: missing("useEffect"), useRef: missing("useRef"), useSyncExternalStore: missing("useSyncExternalStore") };
    });
    // A client module is a reference on the server: it draws nothing in that pass.
    vi.doMock("../../src/screen/picture.tsx", () => ({ PictureHost: () => null, FailableImage: () => null }));
    const { FractalScreen } = await import("../../src/index.ts");
    const column = { type: "column", data: { children: [
      { type: "image", data: { image_url: "https://example.com/a.png", semantic_label: "A" } },
      { type: "avatar", data: { initials: "OR", status: "online" } },
      { type: "avatar", data: { image_url: "https://example.com/a.png", badge_image_url: "https://example.com/b.png", initials: "OR" } },
      { type: "avatar_group", data: { children: [{ type: "avatar", data: { initials: "A" } }] } },
    ] } };
    const { createElement } = await import("react");
    const html = renderToStaticMarkup(createElement(FractalScreen, { block: column }));
    expect(html).toContain("example.com/a.png");
    vi.doUnmock("react");
    vi.doUnmock("../../src/screen/picture.tsx");
  });
});

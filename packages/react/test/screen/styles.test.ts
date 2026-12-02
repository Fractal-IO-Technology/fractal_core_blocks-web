import { describe, expect, it } from "vitest";
import { FRACTAL_STYLES } from "../../src/index.ts";

/** The press, hover and blueprint rules the composer's Tailwind classes drew (Wireframe), as plain CSS. */
describe("FRACTAL_STYLES", () => {
  const rules = FRACTAL_STYLES.replace(/\s+/g, " ");

  it("shows a state layer while its press group is pressed", () => {
    expect(rules).toContain("[data-fio-press]:active [data-fio-state-layer] { opacity: 1 !important; }");
  });

  it("shows a bar's pressed overlay while the bar is pressed, and its hovered one while hovered where the device hovers", () => {
    expect(rules).toContain('[data-fio-bar]:active [data-fio-bar-layer="pressed"] { opacity: 1 !important; }');
    expect(rules).toContain('@media (hover: hover) { [data-fio-bar]:hover [data-fio-bar-layer="hovered"] { opacity: 1 !important; } }');
  });

  it("outlines a blueprint frame without taking space, as a positioned box", () => {
    expect(rules).toContain(
      "[data-fio-blueprint] { position: relative; outline-style: solid; outline-width: 1px; outline-offset: -1px; outline-color: color-mix(in oklab, #BFD9FF 35%, transparent); }",
    );
  });
});

// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import type { IconProps } from "../src/icon-provider.ts";
import { LucideIcons } from "../src/index.ts";

afterEach(cleanup);

const base: IconProps = { name: "chevron.right", size: 24, color: "#FF156C", weight: 400, rotation: 0 };

function svgOf(container: HTMLElement): SVGSVGElement {
  const svg = container.querySelector("svg");
  if (svg === null) throw new Error(`no svg in ${container.innerHTML}`);
  return svg;
}

describe("LucideIcons", () => {
  it("draws the mapped Lucide glyph at the symbol's size, color, stroke and rotation", () => {
    const { container } = render(<LucideIcons {...base} name="magnifyingglass" size={17} weight={900} rotation={90} />);
    const svg = svgOf(container);
    expect(svg.getAttribute("class")).toBe("lucide lucide-search");
    expect(svg.getAttribute("width")).toBe("17");
    expect(svg.getAttribute("height")).toBe("17");
    expect(svg.getAttribute("stroke-width")).toBe("3");
    expect(svg.style.width).toBe("17px");
    expect(svg.style.height).toBe("17px");
    expect(svg.style.flexShrink).toBe("0");
    expect(svg.style.color).toBe("rgb(255, 21, 108)");
    expect(svg.style.transform).toBe("rotate(90deg)");
  });

  it("follows the weight with the stroke width (100 ultra light to 900 black)", () => {
    const strokes = [100, 400, 650, 900].map((weight) => {
      const { container } = render(<LucideIcons {...base} weight={weight} />);
      const stroke = svgOf(container).getAttribute("stroke-width");
      cleanup();
      return stroke;
    });
    expect(strokes).toEqual(["1", "1.75", "2.38", "3"]);
  });

  it("drops the .fill variant and trailing qualifiers when looking a name up", () => {
    const classes = ["heart.fill", "chevron.right.circle.fill", "person.crop.circle", "bell.badge.fill"].map((name) => {
      const { container } = render(<LucideIcons {...base} name={name} />);
      // The first glyph class; newer Lucide releases append alias classes after it.
      const cls = svgOf(container).getAttribute("class")?.split(" ").slice(0, 2).join(" ");
      cleanup();
      return cls;
    });
    expect(classes).toEqual([
      "lucide lucide-heart",
      "lucide lucide-circle-chevron-right",
      "lucide lucide-user",
      "lucide lucide-bell",
    ]);
  });

  it("names a labeled glyph for assistive technology", () => {
    render(<LucideIcons {...base} name="xmark" label="Close" />);
    const icon = screen.getByRole("img", { name: "Close" });
    expect(icon.tagName.toLowerCase()).toBe("svg");
    expect(icon.getAttribute("aria-hidden")).toBeNull();
  });

  it("hides an unlabeled or empty-labeled glyph from assistive technology", () => {
    const { container } = render(
      <>
        <LucideIcons {...base} />
        <LucideIcons {...base} label="" />
      </>,
    );
    expect(screen.queryAllByRole("img")).toHaveLength(0);
    const svgs = container.querySelectorAll("svg");
    expect(svgs).toHaveLength(2);
    for (const svg of svgs) expect(svg.getAttribute("aria-hidden")).toBe("true");
  });

  it("falls back to the base name of an unknown qualified name", () => {
    const { container } = render(<LucideIcons {...base} name="gear.fillx" />);
    expect(svgOf(container).getAttribute("class")).toBe("lucide lucide-settings");
  });

  it("keeps the box and draws nothing for an empty or unknown name", () => {
    for (const name of ["", "nope", "unknown.glyph"]) {
      const { container } = render(<LucideIcons {...base} name={name} rotation={-45} />);
      expect(container.querySelector("svg")).toBeNull();
      const span = container.querySelector("span");
      expect(span?.getAttribute("aria-hidden")).toBe("true");
      expect(span?.style.display).toBe("inline-block");
      expect(span?.style.width).toBe("24px");
      expect(span?.style.transform).toBe("rotate(-45deg)");
      cleanup();
    }
  });

  // Literal markup of the composer's SfSymbol (fractal-composer, screen-editor/SfSymbol.tsx) for the
  // same props, rendered with renderToStaticMarkup. The glyphs chosen draw the same paths in every
  // Lucide 1.x release seen so far, so the literals pin our markup, not a Lucide version.
  it.each([
    [
      { ...base },
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true" style="width:24px;height:24px;flex-shrink:0;color:#FF156C"><path d="m9 18 6-6-6-6"></path></svg>',
    ],
    [
      { name: "xmark", size: 20, color: "#123456", weight: 650, rotation: 0, label: 'Close "dialog" & <x>' },
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.38" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" role="img" aria-label="Close &quot;dialog&quot; &amp; &lt;x&gt;" style="width:20px;height:20px;flex-shrink:0;color:#123456"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    ],
    [
      { name: "plus", size: 17, color: "rgba(0,0,0,0.5)", weight: 100, rotation: 90, label: "Add" },
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" role="img" aria-label="Add" style="width:17px;height:17px;flex-shrink:0;color:rgba(0,0,0,0.5);transform:rotate(90deg)"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>',
    ],
    [
      { name: "nope", size: 13.5, color: "currentColor", weight: 900, rotation: -45, label: "" },
      '<span aria-hidden="true" style="width:13.5px;height:13.5px;flex-shrink:0;color:currentColor;transform:rotate(-45deg);display:inline-block"></span>',
    ],
    [
      { name: "", size: 24, color: "#FF156C", weight: 400, rotation: 0, label: "Empty" },
      '<span role="img" aria-label="Empty" style="width:24px;height:24px;flex-shrink:0;color:#FF156C;display:inline-block"></span>',
    ],
  ] satisfies [IconProps, string][])("matches SfSymbol's markup for %o", (props, expected) => {
    expect(renderToStaticMarkup(<LucideIcons {...props} />)).toBe(expected);
  });
});

describe("LucideIcons: a fallback glyph", () => {
  it("draws the fallback when the symbol is not mapped, and the symbol itself when it is", () => {
    const missing = render(<LucideIcons {...base} name="no.such.symbol.at.all" fallback="person" />).container;
    expect(svgOf(missing).getAttribute("class")).toBe("lucide lucide-user");
    cleanup();
    const mapped = render(<LucideIcons {...base} name="magnifyingglass" fallback="person" />).container;
    expect(svgOf(mapped).getAttribute("class")).toBe("lucide lucide-search");
  });

  it("keeps the empty box for an unknown symbol without a fallback", () => {
    const { container } = render(<LucideIcons {...base} name="no.such.symbol.at.all" />);
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("span")).not.toBeNull();
  });
});

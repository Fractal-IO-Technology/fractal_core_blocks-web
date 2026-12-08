import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FractalScreen, defaultBlockFrame } from "../../src/index.ts";
import type { BlockFrameInfo } from "../../src/index.ts";

const text = (value: string) => ({ type: "text", data: { text: value } });
const screen = {
  type: "column",
  data: { children: [text("Title"), { type: "responsive", data: { compact: text("Phone"), expanded: { type: "row", data: { children: [text("Tablet"), text("Side")] } } } }] },
};

describe("FractalScreen with a responsive block", () => {
  it("draws the smallest size without a width, which is what a server draws", () => {
    expect(render(<FractalScreen block={screen} />).container.textContent).toBe("TitlePhone");
  });

  it("draws the child of the width it is given, and only that one", () => {
    expect(render(<FractalScreen block={screen} width={390} />).container.textContent).toBe("TitlePhone");
    expect(render(<FractalScreen block={screen} width={1024} />).container.textContent).toBe("TitleTabletSide");
  });

  it("draws again for a new width", () => {
    const { container, rerender } = render(<FractalScreen block={screen} width={390} />);
    rerender(<FractalScreen block={screen} width={840} />);
    expect(container.textContent).toBe("TitleTabletSide");
  });

  it("gives every block its path in the document, through the size that is shown, and no frame to the responsive block", () => {
    const frames: BlockFrameInfo[] = [];
    render(<FractalScreen block={screen} width={840} renderBlockFrame={(info, body) => (frames.push(info), defaultBlockFrame(info, body))} />);
    expect(frames.map((info) => `${info.key} ${info.type}`)).toEqual([
      "root column",
      "children.0 text",
      "children.1.expanded row",
      "children.1.expanded.children.0 text",
      "children.1.expanded.children.1 text",
    ]);
  });
});

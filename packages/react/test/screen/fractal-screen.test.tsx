import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { defaultRegistry } from "@fractalio/renderer-core";
import type { BlockRenderer } from "@fractalio/renderer-core";
import { FractalScreen } from "../../src/index.ts";
import type { BlockFrameInfo, IconProps } from "../../src/index.ts";

const text = (value: string, id?: string) => ({ type: "text", data: { ...(id === undefined ? {} : { id }), text: value } });
const column = (...children: unknown[]) => ({ type: "column", data: { alignment: "start", spacing: 0, children } });
const iconButton = { type: "icon_button", data: { id: "close", system_name: "xmark", icon_size: 17, size: { width: 40, height: 40 } } };
const search = { type: "search", data: { id: "find", placeholder: "Search", is_editable: true } };

describe("FractalScreen", () => {
  it("draws the root block and resolves its slots recursively", () => {
    const { container } = render(<FractalScreen block={column(text("One"), column(text("Two"), column(text("Three"))))} />);
    expect(container.textContent).toBe("OneTwoThree");
    expect(screen.getByText("Three").tagName).toBe("SPAN");
  });

  it("draws nothing for a block type the registry does not know", () => {
    const { container } = render(<FractalScreen block={{ type: "nope", data: {} }} />);
    expect(container.innerHTML).toBe("");
  });

  it("skips a slot whose value is not a block", () => {
    const pair: BlockRenderer = {
      type: "pair",
      render: () => ({ kind: "box", style: {}, children: [0, 1, 2].map((index) => ({ kind: "slot", key: "items", index, context: { axis: "v" } }) as const) }),
    };
    const block = { type: "pair", data: { items: [text("Kept"), "not a block", { type: 3, data: {} }] } };
    const { container } = render(<FractalScreen block={block} registry={defaultRegistry.with(pair)} />);
    expect(container.textContent).toBe("Kept");
    expect(container.querySelectorAll("span")).toHaveLength(1);
  });

  it("draws the blueprint: each block outlined and titled by its type and id, paint dropped", () => {
    const { container } = render(<FractalScreen block={column(text("One", "first"))} appearance="blueprint" />);
    const frames = container.querySelectorAll("[data-fio-blueprint]");
    expect([...frames].map((frame) => frame.getAttribute("title"))).toEqual(["column", "text · first"]);
    expect(container.textContent).toBe("One");
  });

  it("draws the rendered appearance by default, without blueprint marks", () => {
    const { container } = render(<FractalScreen block={column(text("One", "first"))} />);
    expect(container.querySelector("[data-fio-blueprint]")).toBeNull();
    expect(container.querySelector("[title]")).toBeNull();
  });

  it("draws the glyphs with a custom icon provider", () => {
    const Icons = ({ name, size }: IconProps) => <b data-glyph={name}>{size}</b>;
    const { container } = render(<FractalScreen block={iconButton} icons={Icons} />);
    expect(container.querySelector("b")?.getAttribute("data-glyph")).toBe("xmark");
  });

  it("draws Lucide glyphs by default", () => {
    const { container } = render(<FractalScreen block={iconButton} />);
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("lucide-x");
  });

  it("draws a block type of your own from a custom registry", () => {
    const badge: BlockRenderer = {
      type: "badge",
      render: (data) => ({ kind: "box", style: { display: "flex" }, role: "button", children: [{ kind: "text", style: {}, runs: [{ text: String(data.label) }] }] }),
    };
    const registry = defaultRegistry.with(badge);
    render(<FractalScreen block={column({ type: "badge", data: { label: "New" } })} registry={registry} />);
    expect(screen.getByRole("button").textContent).toBe("New");
  });

  it("lets a decorator draw each block's frame with its key, type, path and part", () => {
    const seen: Omit<BlockFrameInfo, "props" | "part" | "renderParts" | "block">[] = [];
    const { container } = render(
      <FractalScreen
        block={column(text("One", "first"), column(text("Two")))}
        renderBlockFrame={(info, children) => {
          seen.push({ key: info.key, type: info.type, id: info.id, path: info.path, appearance: info.appearance });
          return (
            <section key={info.key} data-key={info.key} {...info.props}>
              {children}
            </section>
          );
        }}
      />,
    );
    expect(seen).toEqual([
      { key: "root", type: "column", id: undefined, path: [], appearance: "render" },
      { key: "children.0", type: "text", id: "first", path: [{ key: "children", index: 0 }], appearance: "render" },
      { key: "children.1", type: "column", id: undefined, path: [{ key: "children", index: 1 }], appearance: "render" },
      { key: "children.1.children.0", type: "text", id: undefined, path: [{ key: "children", index: 1 }, { key: "children", index: 0 }], appearance: "render" },
    ]);
    expect([...container.querySelectorAll("section")].map((frame) => frame.getAttribute("data-key"))).toEqual(["root", "children.0", "children.1", "children.1.children.0"]);
  });

  it("hands the decorator a part renderer for the block's other parts (a dropdown's open state)", () => {
    let open: unknown;
    render(
      <FractalScreen
        block={{ type: "dropdown_menu", data: { entries: [{ value: "ar", label: "Argentina" }] } }}
        renderBlockFrame={(info, children) => {
          open = info.part.menu === undefined ? undefined : info.renderParts(info.part.menu.openChildren);
          return <div {...info.props}>{children}</div>;
        }}
      />,
    );
    expect(Array.isArray(open)).toBe(true);
  });

  it("marks a pressable frame and its state layer for the press stylesheet", () => {
    const { container } = render(<FractalScreen block={iconButton} />);
    const frame = container.firstElementChild as HTMLElement;
    expect(frame.hasAttribute("data-fio-press")).toBe(true);
    expect(frame.querySelector("[data-fio-state-layer]")?.getAttribute("style")).toContain("opacity: 0");
  });

  it("marks a search bar as its own press and hover group", () => {
    const { container } = render(<FractalScreen block={search} />);
    const frame = container.firstElementChild as HTMLElement;
    expect(frame.hasAttribute("data-fio-bar")).toBe(true);
    expect(frame.hasAttribute("data-fio-press")).toBe(false);
    expect([...frame.querySelectorAll("[data-fio-bar-layer]")].map((layer) => layer.getAttribute("data-fio-bar-layer"))).toEqual(["pressed", "hovered"]);
    expect(screen.getByRole("searchbox")).toBe(frame);
  });

  it("draws an editable search bar's static line, with no field to type in", () => {
    render(<FractalScreen block={search} />);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("draws a pin_input's hidden field, read-only, and none in the blueprint", () => {
    const pin = { type: "pin_input", data: { length: 4, value: "12", config: { keyboard_type: "number_pad" } } };
    render(<FractalScreen block={pin} />);
    expect((screen.getByRole("textbox", { name: "PIN code" }) as HTMLInputElement).readOnly).toBe(true);
    const { container } = render(<FractalScreen block={pin} appearance="blueprint" />);
    expect(container.querySelector("input")).toBeNull();
  });

  it("draws a dropdown_menu closed, as a popup button frame", () => {
    const { container } = render(<FractalScreen block={{ type: "dropdown_menu", data: { entries: [{ value: "ar", label: "Argentina" }] } }} />);
    const frame = container.firstElementChild as HTMLElement;
    expect(frame.getAttribute("aria-haspopup")).toBe("listbox");
    expect(frame.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector("[role=listbox]")).toBeNull();
  });

  it("keeps a progress bar role on the bar, never on the frame", () => {
    const { container } = render(<FractalScreen block={{ type: "stat_progress_track", data: { fill_fraction: 0.5, size: { height: 30 } } }} />);
    expect((container.firstElementChild as HTMLElement).hasAttribute("role")).toBe(false);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("50");
  });
});

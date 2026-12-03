import { fireEvent, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { FractalScreen } from "../../src/index.ts";

const column = (...children: unknown[]) => ({ type: "column", data: { alignment: "start", spacing: 8, children } });
const avatar = (data: Record<string, unknown> = {}) => ({ type: "avatar", data });

/** A picture the browser finished before React saw it (a server-rendered page): `complete` with this natural width, no event. */
function finishedBeforeHydration(naturalWidth: number): void {
  Object.defineProperty(HTMLImageElement.prototype, "complete", { configurable: true, get: () => true });
  Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", { configurable: true, get: () => naturalWidth });
}

afterEach(() => {
  Reflect.deleteProperty(HTMLImageElement.prototype, "complete");
  Reflect.deleteProperty(HTMLImageElement.prototype, "naturalWidth");
});

describe("FractalScreen: avatar", () => {
  it("treats a picture that failed before hydration as an error: no picture, the initials and the badge fill (S4, S16b, S16f)", () => {
    finishedBeforeHydration(0);
    const { container } = render(<FractalScreen block={avatar({ image_url: "https://example.com/a.png", badge_image_url: "https://example.com/logo.png", initials: "OR" })} />);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.textContent).toBe("OR");
  });

  it("treats a picture that loaded before hydration as loaded: only the picture shows (S16b)", () => {
    finishedBeforeHydration(40);
    const { container } = render(<FractalScreen block={avatar({ image_url: "https://example.com/a.png", initials: "OR" })} />);
    expect(container.querySelectorAll("img")).toHaveLength(1);
    expect(container.textContent).toBe("");
  });

  it("draws one named image: the frame is an img with the label, and the initials are hidden from assistive technology", () => {
    const { container } = render(<FractalScreen block={avatar({ initials: "OR", semantic_label: "Olivia Rhye", status: "online" })} />);
    const frame = container.querySelector("[role=img]");
    expect(frame?.getAttribute("aria-label")).toBe("Olivia Rhye");
    expect(container.textContent).toBe("OR");
    const hidden = [...container.querySelectorAll("[aria-hidden=true]")];
    expect(hidden).toHaveLength(2);
    expect(hidden[0]?.textContent).toBe("OR");
    expect(frame?.contains(hidden[0] ?? null)).toBe(true);
  });

  it("is a button with an on_tap and has no role without a label", () => {
    const events = [{ event_id: "open", event_type: "on_tap" }];
    expect(render(<FractalScreen block={avatar({ events, initials: "OR" })} />).container.querySelector("[role=button]")).not.toBeNull();
    const plain = render(<FractalScreen block={avatar({ initials: "OR" })} />).container;
    expect(plain.querySelector("[role]")).toBeNull();
    expect(plain.querySelector("[aria-hidden=true]")?.textContent).toBe("OR");
  });

  it("draws the loaded picture over the initials as a hidden, covering image", () => {
    const { container } = render(<FractalScreen block={avatar({ image_url: "https://example.com/a.png", initials: "OR" })} />);
    const picture = container.querySelector("img");
    expect(picture?.getAttribute("src")).toBe("https://example.com/a.png");
    expect(picture?.getAttribute("alt")).toBe("");
    expect(picture?.getAttribute("aria-hidden")).toBe("true");
    expect(picture?.style.objectFit).toBe("cover");
  });

  it("shows the initials until the picture loads, then only the picture, and keeps them when it fails (S16b)", () => {
    const block = avatar({ image_url: "https://example.com/a.png", initials: "OR" });
    const { container } = render(<FractalScreen block={block} />);
    expect(container.textContent).toBe("OR");
    fireEvent.load(container.querySelector("img") as HTMLImageElement);
    expect(container.textContent).toBe("");
    expect(container.querySelectorAll("img")).toHaveLength(1);
    fireEvent.error(container.querySelector("img") as HTMLImageElement);
    expect(container.textContent).toBe("OR");
  });

  it("draws nothing for a picture that fails, no broken image: the initials, or the badge's fill (S4, S7)", () => {
    const { container } = render(<FractalScreen block={avatar({ image_url: "https://example.com/a.png", badge_image_url: "https://example.com/logo.png", initials: "OR" })} />);
    expect(container.querySelectorAll("img")).toHaveLength(2);
    for (const img of [...container.querySelectorAll("img")]) fireEvent.error(img);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.textContent).toBe("OR");
  });

  it("replaces the placeholder glyph too, and draws the initials in static markup (no load state)", () => {
    const { container } = render(<FractalScreen block={avatar({ image_url: "https://example.com/a.png" })} />);
    expect(container.querySelector("svg")).not.toBeNull();
    fireEvent.load(container.querySelector("img") as HTMLImageElement);
    expect(container.querySelector("svg")).toBeNull();
    expect(renderToStaticMarkup(<FractalScreen block={avatar({ image_url: "https://example.com/a.png", initials: "OR" })} />)).toContain("OR");
  });

  it("starts over when the picture changes", () => {
    const { container, rerender } = render(<FractalScreen block={avatar({ image_url: "https://example.com/a.png", initials: "OR" })} />);
    fireEvent.load(container.querySelector("img") as HTMLImageElement);
    rerender(<FractalScreen block={avatar({ image_url: "https://example.com/b.png", initials: "OR" })} />);
    expect(container.textContent).toBe("OR");
  });

  it("draws the verified tick as a filled seal with a white check (S16c)", () => {
    const { container } = render(<FractalScreen block={avatar({ is_verified: true, initials: "OR" })} />);
    const seal = container.querySelector("svg.lucide-badge-check");
    expect(seal?.getAttribute("fill")).toBe("rgb(43, 127, 255)");
    expect(container.querySelector("svg.lucide-check")?.getAttribute("fill")).toBe("none");
  });

  it("draws the placeholder glyph, and person for a name the icon provider does not know", () => {
    const known = render(<FractalScreen block={avatar({ system_name: "star" })} />).container.querySelector("svg");
    expect(known?.getAttribute("class")).toContain("lucide-star");
    const unknown = render(<FractalScreen block={avatar({ system_name: "no.such.symbol.at.all" })} />).container.querySelector("svg");
    expect(unknown?.getAttribute("class")).toContain("lucide-user");
    expect(render(<FractalScreen block={avatar()} />).container.querySelector("svg")?.getAttribute("class")).toContain("lucide-user");
  });

  it("frames each avatar as a block of its own, with its path and type for a host", () => {
    const seen: string[] = [];
    render(
      <FractalScreen
        block={column(avatar({ initials: "A" }), avatar({ initials: "B" }))}
        renderBlockFrame={(info, children) => {
          seen.push(`${info.key}:${info.type}`);
          return <div {...info.props}>{children}</div>;
        }}
      />,
    );
    expect(seen).toEqual(["root:column", "children.0:avatar", "children.1:avatar"]);
  });

  it("draws the blueprint with the same structure and no paint", () => {
    const { container } = render(<FractalScreen block={avatar({ initials: "OR", status: "online" })} appearance="blueprint" />);
    expect(container.textContent).toBe("OR");
    expect(container.innerHTML).not.toContain("rgb(0, 201, 80)");
  });
});

describe("FractalScreen: avatar_group", () => {
  const group = (data: Record<string, unknown>) => ({ type: "avatar_group", data });
  const people = (...initials: string[]) => initials.map((text) => avatar({ initials: text }));

  it("draws each child as a framed avatar and the +N avatar as readable text", () => {
    const seen: string[] = [];
    const { container } = render(
      <FractalScreen
        block={group({ control_size: "xs", max_avatars: 3, semantic_label: "Project members", children: people("A", "B", "C", "D", "E") })}
        renderBlockFrame={(info, children) => {
          seen.push(`${info.key}:${info.type}`);
          return <div {...info.props}>{children}</div>;
        }}
      />,
    );
    expect(seen).toEqual(["root:avatar_group", "children.0:avatar", "children.1:avatar"]);
    expect(container.querySelector("[role=group]")?.getAttribute("aria-label")).toBe("Project members");
    expect(container.textContent).toBe("AB+3");
    const plus = [...container.querySelectorAll("span")].find((span) => span.textContent === "+3");
    expect(plus?.closest("[aria-hidden=true]")).toBeNull();
  });

  it("draws the children with the group's size and ring whatever their own say", () => {
    const { container } = render(<FractalScreen block={group({ control_size: "sm", children: [avatar({ initials: "A", control_size: "2xl", size: { width: 90 } })] })} />);
    const frames = [...container.querySelectorAll<HTMLElement>("div")].filter((div) => div.style.containerType === "size");
    expect(frames).toHaveLength(1);
    expect(frames[0]?.style.width).toBe("32px");
    const shadow = (frames[0]?.firstElementChild as HTMLElement | null)?.style.boxShadow;
    expect(shadow).toContain("1.5px");
    expect(shadow).toContain("rgb(255, 255, 255)");
  });

  it("skips a child that is not an avatar", () => {
    const { container } = render(<FractalScreen block={group({ children: [{ type: "text", data: { text: "x" } }, avatar({ initials: "A" }), { initials: "AB" }] })} />);
    expect(container.textContent).toBe("A");
  });
});

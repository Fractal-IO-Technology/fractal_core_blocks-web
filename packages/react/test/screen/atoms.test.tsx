import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { BoxPart, ImagePart, TextPart } from "@fractalio/renderer-core";
import { BoxAtom, IconAtom, ImageAtom, PinField, TextAtom } from "../../src/screen/atoms.tsx";
import type { IconProps } from "../../src/icon-provider.ts";

const box = (fields: Partial<BoxPart> = {}): BoxPart => ({ kind: "box", style: {}, children: [], ...fields });

describe("BoxAtom", () => {
  it("draws a div with the part's style and its children", () => {
    const { container } = render(
      <BoxAtom part={box({ style: { display: "flex", paddingTop: 4 } })}>
        <span>inside</span>
      </BoxAtom>,
    );
    const element = container.firstElementChild as HTMLElement;
    expect(element.tagName).toBe("DIV");
    expect(element.style.display).toBe("flex");
    expect(element.style.paddingTop).toBe("4px");
    expect(element.textContent).toBe("inside");
    expect(element.attributes).toHaveLength(1);
  });

  it("carries the tooltip, role and aria state of the part", () => {
    render(<BoxAtom part={box({ title: "Close", role: "checkbox", ariaChecked: "mixed", ariaDisabled: true, ariaLabel: "Accept" })} />);
    const element = screen.getByRole("checkbox");
    expect(element.getAttribute("title")).toBe("Close");
    expect(element.getAttribute("aria-checked")).toBe("mixed");
    expect(element.getAttribute("aria-disabled")).toBe("true");
    expect(element.getAttribute("aria-label")).toBe("Accept");
  });

  it("carries a progress bar's value range", () => {
    render(<BoxAtom part={box({ role: "progressbar", ariaValue: { min: 0, max: 100, now: 61, text: "61" } })} />);
    const bar = screen.getByRole("progressbar");
    expect([bar.getAttribute("aria-valuemin"), bar.getAttribute("aria-valuemax"), bar.getAttribute("aria-valuenow"), bar.getAttribute("aria-valuetext")]).toEqual(["0", "100", "61", "61"]);
  });

  it.each([
    [{ pressable: true } as const, "data-fio-press", ""],
    [{ stateLayer: true } as const, "data-fio-state-layer", ""],
    [{ stateLayer: true, barLayer: "pressed" } as const, "data-fio-bar-layer", "pressed"],
    [{ stateLayer: true, barLayer: "hovered" } as const, "data-fio-bar-layer", "hovered"],
  ])("marks a %o box with %s", (fields, attribute, value) => {
    const { container } = render(<BoxAtom part={box(fields)} />);
    const element = container.firstElementChild as HTMLElement;
    expect(element.getAttribute(attribute)).toBe(value);
    expect(element.attributes).toHaveLength(1);
  });
});

describe("TextAtom", () => {
  const text = (fields: Partial<TextPart>): TextPart => ({ kind: "text", style: { fontSize: 13 }, runs: [{ text: "Hello" }], ...fields });

  it("draws one plain run as the span's text", () => {
    const { container } = render(<TextAtom part={text({})} />);
    expect(container.innerHTML).toBe('<span style="font-size: 13px;">Hello</span>');
  });

  it("draws styled runs as nested spans", () => {
    const { container } = render(<TextAtom part={text({ runs: [{ text: "Hi " }, { text: "there", style: { fontWeight: 700 } }] })} />);
    expect(container.innerHTML).toBe('<span style="font-size: 13px;"><span>Hi </span><span style="font-weight: 700;">there</span></span>');
  });

  it("draws an editable line as a bare input starting with its value", () => {
    render(<TextAtom part={text({ input: { value: "Chile", placeholder: "Country", enabled: false } })} />);
    const field = screen.getByRole("textbox", { name: "Country" }) as HTMLInputElement;
    expect(field.value).toBe("Chile");
    expect(field.placeholder).toBe("Country");
    expect(field.disabled).toBe(true);
    expect(field.hasAttribute("data-fio-menu-query")).toBe(true);
    expect(field.style.fontSize).toBe("13px");
    expect(field.style.margin).toBe("0px");
    expect(field.style.outlineStyle).toBe("none");
  });

  it("draws a search line as its static text (typing is not drawn yet)", () => {
    const searchInput = { value: "", placeholder: "Search", inputMode: "text", enterKeyHint: "done", autoCapitalize: "none", autoFocus: false } as const;
    const { container } = render(<TextAtom part={text({ runs: [{ text: "Search" }], searchInput })} />);
    expect(container.innerHTML).toBe('<span style="font-size: 13px;">Search</span>');
  });
});

describe("ImageAtom", () => {
  const image = (fields: Partial<ImagePart>): ImagePart => ({ kind: "image", style: { objectFit: "cover" }, src: "https://example.com/a.png", ...fields });

  it("draws an img named by its label", () => {
    render(<ImageAtom part={image({ label: "A dog", scale: 2 })} />);
    const img = screen.getByRole("img", { name: "A dog" }) as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("https://example.com/a.png");
    expect(img.getAttribute("srcset")).toBe("https://example.com/a.png 2x");
    expect(img.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(img.getAttribute("draggable")).toBe("false");
  });

  it("hides a hidden picture from assistive technology", () => {
    const { container } = render(<ImageAtom part={image({ label: "A dog", hidden: true })} />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("alt")).toBe("");
    expect(img?.getAttribute("aria-hidden")).toBe("true");
  });

  it("draws a repeated picture as a labeled background box", () => {
    render(<ImageAtom part={image({ background: true, label: "Tiles" })} />);
    expect(screen.getByRole("img", { name: "Tiles" }).tagName).toBe("DIV");
  });

  it("hides an unlabeled background box", () => {
    const { container } = render(<ImageAtom part={image({ background: true })} />);
    expect(container.innerHTML).toBe('<div aria-hidden="true" style="object-fit: cover;"></div>');
  });
});

describe("IconAtom", () => {
  it("draws the glyph through the icon provider, without the part's kind", () => {
    const received: IconProps[] = [];
    const Icons = (props: IconProps) => {
      received.push(props);
      return <i data-name={props.name} />;
    };
    const { container } = render(<IconAtom part={{ kind: "icon", name: "star", size: 12, color: "#000", weight: 400, rotation: 0 }} icons={Icons} />);
    expect(container.innerHTML).toBe('<i data-name="star"></i>');
    expect(received).toEqual([{ name: "star", size: 12, color: "#000", weight: 400, rotation: 0 }]);
  });
});

describe("PinField", () => {
  it("draws a read-only, invisible field over the cells with the keyboard and the prefilled value", () => {
    render(<PinField field={{ inputMode: "numeric", maxLength: 6, value: "12", enabled: true }} />);
    const field = screen.getByRole("textbox", { name: "PIN code" }) as HTMLInputElement;
    expect(field.value).toBe("12");
    expect(field.readOnly).toBe(true);
    expect(field.disabled).toBe(false);
    expect(field.getAttribute("inputmode")).toBe("numeric");
    expect(field.getAttribute("autocomplete")).toBe("one-time-code");
    expect(field.style.position).toBe("absolute");
    expect(field.style.opacity).toBe("0");
  });

  it("takes typing only when an onEdit takes it, showing the value it is given", () => {
    const onEdit = vi.fn();
    render(<PinField field={{ inputMode: "numeric", maxLength: 4, value: "1", enabled: true }} onEdit={onEdit} />);
    const field = screen.getByRole("textbox", { name: "PIN code" }) as HTMLInputElement;

    expect(field.readOnly).toBe(false);
    fireEvent.change(field, { target: { value: "12" } });
    expect(onEdit).toHaveBeenCalledWith("12");
    expect(field.value).toBe("1");
  });
});

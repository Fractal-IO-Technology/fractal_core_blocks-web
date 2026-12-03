import { describe, expect, it } from "vitest";
import { num, obj, str, url } from "../src/domain/values.ts";

describe("value readers", () => {
  it("str reads a non-empty string", () => {
    expect(str("title")).toBe("title");
    expect(str("")).toBeUndefined();
    expect(str(3)).toBeUndefined();
  });

  it("num reads a finite number", () => {
    expect(num(0)).toBe(0);
    expect(num(-2.5)).toBe(-2.5);
    expect(num(Number.NaN)).toBeUndefined();
    expect(num(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(num("4")).toBeUndefined();
  });

  it("obj reads a plain object", () => {
    const value = { a: 1 };
    expect(obj(value)).toBe(value);
    expect(obj(null)).toBeUndefined();
    expect(obj([1])).toBeUndefined();
    expect(obj("x")).toBeUndefined();
  });

  it("url reads a string that parses as an absolute URL", () => {
    expect(url("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(url("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA");
    expect(url("/relative/a.png")).toBeUndefined();
    expect(url("not a url")).toBeUndefined();
    expect(url("")).toBeUndefined();
    expect(url(3)).toBeUndefined();
  });
});

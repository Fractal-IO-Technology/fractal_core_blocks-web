import { describe, expect, it } from "vitest";
import { parseResponse } from "../../src/application/index.ts";

const navigate = { navigate: { screen_id: "confirmation" } };

describe("parseResponse", () => {
  it("returns the messages of a valid response, in order", () => {
    const result = parseResponse(JSON.stringify({ fractal: "1.0", messages: [navigate, { error: { code: "sold_out", message: "Sold out." } }] }));

    expect(result).toEqual({ ok: true, messages: [navigate, { error: { code: "sold_out", message: "Sold out." } }] });
  });

  it("accepts a higher minor of the supported major", () => {
    expect(parseResponse(JSON.stringify({ fractal: "1.7", messages: [navigate] })).ok).toBe(true);
  });

  it("ignores other top-level keys: they are transport data", () => {
    expect(parseResponse(JSON.stringify({ fractal: "1.0", messages: [navigate], status: "ok", meta: { id: 1 } }))).toEqual({ ok: true, messages: [navigate] });
  });

  it("refuses a body that is not JSON", () => {
    const result = parseResponse("<html>Bad gateway</html>");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("not JSON");
  });

  it("refuses a major it does not support, naming the version found and the one supported", () => {
    const result = parseResponse(JSON.stringify({ fractal: "2.0", messages: [navigate] }));

    expect(result).toEqual({ ok: false, reason: "unsupported 'fractal' version \"2.0\"; this renderer supports major version 1" });
  });

  it("refuses the whole response when any message is invalid, saying where", () => {
    const result = parseResponse(JSON.stringify({ fractal: "1.0", messages: [navigate, { navigate: {} }] }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("messages.1");
  });

  it("refuses a body that is JSON but not an object", () => {
    expect(parseResponse("[]").ok).toBe(false);
    expect(parseResponse("null").ok).toBe(false);
  });

  describe("a screen message", () => {
    const screen = (root: unknown, extra: Record<string, unknown> = {}) => JSON.stringify({ fractal: "1.0", messages: [{ screen: { fractal: "1.0", data: root, ...extra } }] });
    const text = (data: Record<string, unknown>) => ({ type: "text", data: { text: "Hi", ...data } });

    it("is accepted with a nested block of an unknown type: receivers skip it without failing the tree", () => {
      const root = { type: "column", data: { children: [text({}), { type: "carousel_3d", data: { speed: 2 } }] } };

      expect(parseResponse(screen(root)).ok).toBe(true);
    });

    it("is accepted when a newer minor adds keys this renderer does not know, on the screen or on its root block", () => {
      expect(parseResponse(screen(text({ future_key: true }), { future_screen_key: 1 })).ok).toBe(true);
    });

    it("is accepted with a nested block whose own data is invalid: that block is drawn as it decodes", () => {
      const root = { type: "column", data: { children: [text({ alignment: "leading" })] } };

      expect(parseResponse(screen(root)).ok).toBe(true);
    });

    it("is refused when the root block is not a contract block", () => {
      const result = parseResponse(screen({ type: "carousel_3d", data: {} }));

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toContain("messages.0.screen.data");
    });

    it("is refused when a key of the root block has the wrong type or a value outside its enumeration", () => {
      expect(parseResponse(screen(text({ alignment: "leading" }))).ok).toBe(false);
      expect(parseResponse(screen(text({ text: 3 }))).ok).toBe(false);
    });

    it("is refused when the screen envelope itself is invalid", () => {
      expect(parseResponse(screen(text({}), { screen_id: "" })).ok).toBe(false);
      expect(parseResponse(JSON.stringify({ fractal: "1.0", messages: [{ screen: { fractal: "3.0", data: text({}) } }] })).ok).toBe(false);
      expect(parseResponse(JSON.stringify({ fractal: "1.0", messages: [{ screen: { fractal: "1.0", data: text({}) }, navigate: { screen_id: "x" } }] })).ok).toBe(false);
    });
  });

  describe("a replace message", () => {
    const replace = (block: unknown, blockId = "greeting") => JSON.stringify({ fractal: "1.0", messages: [{ replace: { block_id: blockId, block } }] });
    const text = (data: Record<string, unknown>) => ({ type: "text", data: { id: "greeting", text: "Hi", ...data } });

    it("is accepted with its block as it came", () => {
      expect(parseResponse(replace(text({})))).toEqual({ ok: true, messages: [{ replace: { block_id: "greeting", block: text({}) } }] });
    });

    it("is accepted with a nested block of an unknown type, or a key this renderer does not know", () => {
      expect(parseResponse(replace({ type: "column", data: { id: "greeting", children: [{ type: "carousel_3d", data: {} }] } })).ok).toBe(true);
      expect(parseResponse(replace(text({ future_key: true }))).ok).toBe(true);
    });

    it("is refused when its block is not a contract block, or has a key of the wrong type, saying where", () => {
      const unknown = parseResponse(replace({ type: "carousel_3d", data: {} }));

      expect(unknown.ok).toBe(false);
      if (!unknown.ok) expect(unknown.reason).toContain("messages.0.replace.block");
      expect(parseResponse(replace(text({ alignment: "leading" }))).ok).toBe(false);
    });

    it("is refused when its envelope is invalid", () => {
      expect(parseResponse(replace(text({}), "")).ok).toBe(false);
    });
  });
});

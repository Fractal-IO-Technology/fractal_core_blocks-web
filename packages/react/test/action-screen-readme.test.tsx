import { act, fireEvent, render, screen as view } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ScreenDocument } from "@fractalio/renderer-core";
import { FRACTAL_STYLES, FractalActionScreen } from "../src/index.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the README's FractalActionScreen example", () => {
  it("posts a tap through fetch with the app's headers and navigates on the answer", async () => {
    const fetch = vi.fn<(url: string, init: { headers: Record<string, string>; body: string; redirect: string }) => Promise<{ status: number; text(): Promise<string> }>>(() =>
      Promise.resolve({ status: 200, text: () => Promise.resolve(JSON.stringify({ fractal: "1.0", messages: [{ navigate: { screen_id: "confirmation" } }] })) }),
    );
    vi.stubGlobal("fetch", fetch);
    const screen = {
      fractal: "1.0",
      screen_id: "booking",
      data: { type: "text_button", data: { id: "confirm", text: "Confirm", events: [{ event_id: "confirm_booking", event_type: "on_tap" }] } },
    } as ScreenDocument;
    const token = () => "token";
    const router = { push: vi.fn() };
    const toast = vi.fn();

    // As in the README:
    render(
      <>
        <style>{FRACTAL_STYLES}</style>
        <FractalActionScreen
          document={screen} // { fractal, screen_id?, data }
          actions={{ url: "https://api.example.com/fractal/actions", headers: () => ({ Authorization: `Bearer ${token()}` }) }}
          onNavigate={(screenId) => router.push(`/screens/${screenId}`)}
          onError={(code, message) => toast(message)}
          onFailure={(failure) => console.warn(failure.kind)}
        />
      </>,
    );

    fireEvent.click(view.getByText("Confirm"));
    await act(async () => {});
    await act(async () => {});

    expect(router.push).toHaveBeenCalledWith("/screens/confirmation");
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe("https://api.example.com/fractal/actions");
    expect(init?.headers).toStrictEqual({ Authorization: "Bearer token", "Content-Type": "application/json" });
    expect(init?.redirect).toBe("manual");
    expect(JSON.parse(init?.body ?? "{}")).toMatchObject({ action: { name: "confirm_booking", screen_id: "booking", source_block_id: "confirm" } });
    expect(toast).not.toHaveBeenCalled();
  });
});

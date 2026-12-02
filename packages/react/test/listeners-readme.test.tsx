import { fireEvent, render, screen as view } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EventBus } from "@fractalio/renderer-core";
import type { BlockFailure, ScreenDocument } from "@fractalio/renderer-core";
import { FractalActionScreen } from "../src/index.ts";
import type { ActionConfig } from "../src/index.ts";

describe("the README's listening example in React", () => {
  it("answers an add_to_cart with a cart_changed the cart badge listens to", () => {
    const screen = {
      fractal: "1.0",
      screen_id: "home",
      data: {
        type: "column",
        data: {
          children: [
            { type: "text_button", data: { text: "Add", events: [{ event_id: "add_to_cart", event_type: "on_tap", local: true }] } },
            { type: "text", data: { id: "badge", text: "0", listens: [{ event_id: "cart_changed", event_type: "on_change", set: { text: { $format: "{event.count}" } } }] } },
          ],
        },
      },
    } as ScreenDocument;
    let size = 0;
    const cart = { add: () => (size += 1) };
    const actions: ActionConfig = { url: "https://api.example.com/fractal/actions", sender: { send: vi.fn() } };
    const handlers = { onNavigate: vi.fn(), onError: vi.fn(), onFailure: vi.fn() };
    const failures: BlockFailure[] = [];

    // As in the README:
    const events = new EventBus();
    events.observe(({ event }) => {
      if (event.event_id === "add_to_cart") events.post({ event_id: "cart_changed", event_type: "on_change", data: { count: cart.add() } });
    });

    render(<FractalActionScreen document={screen} actions={actions} events={events} onBlockFailure={(failure) => failures.push(failure)} {...handlers} />);
    fireEvent.click(view.getByText("Add"));
    fireEvent.click(view.getByText("Add"));

    expect(view.getByText("2")).toBeTruthy();
    expect(actions.sender?.send).not.toHaveBeenCalled();
    expect(failures).toEqual([]);
  });
});

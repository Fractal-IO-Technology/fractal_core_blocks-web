import { describe, expect, it, vi } from "vitest";
import { ActionSession, gestureEvents, InputValues, systemClock } from "../src/index.ts";
import type { ActionRequest, ActionSender } from "../src/index.ts";

describe("the README's actions example", () => {
  it("posts a tap with the screen's values and applies the answer", async () => {
    const requests: ActionRequest[] = [];
    const sender: ActionSender = {
      send: (request) => {
        requests.push(request);
        return Promise.resolve({ status: 200, body: JSON.stringify({ fractal: "1.0", messages: [{ navigate: { screen_id: "confirmation" } }] }) });
      },
    };
    const navigate = vi.fn();

    // As in the README:
    const values = new InputValues();
    let shown = { fractal: "1.0", screen_id: "booking", data: { type: "column", data: {} } };
    const session = new ActionSession({
      url: "https://api.example.com/fractal/actions",
      headers: () => ({ Authorization: "Bearer token" }),
      sender,
      clock: systemClock,
      values,
      screenId: () => shown.screen_id,
      target: { showScreen: (document) => (shown = document as typeof shown), replaceBlock: () => undefined, navigate, error: () => undefined },
      onFailure: () => undefined,
    });
    values.register("guests", () => "2");
    const button = { id: "confirm", events: [{ event_id: "confirm_booking", event_type: "on_tap" }] };
    for (const event of gestureEvents(button, "on_tap")) session.fire({ event, sourceBlockId: button.id });

    await session.idle();
    expect(navigate).toHaveBeenCalledWith("confirmation");
    const action = (JSON.parse(requests[0]?.body ?? "{}") as { action: Record<string, unknown> }).action;
    expect(action).toMatchObject({ name: "confirm_booking", event_type: "on_tap", screen_id: "booking", source_block_id: "confirm", values: { guests: "2" } });
    expect(requests[0]?.headers).toMatchObject({ Authorization: "Bearer token", "Content-Type": "application/json" });
  });

  it("reads the machine's time through systemClock", () => {
    const before = Date.now();
    const now = systemClock.now().getTime();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });
});

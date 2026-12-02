import { afterEach, describe, expect, it, vi } from "vitest";
import { FetchActionSender } from "../../src/adapters/index.ts";
import type { FetchFunction, FetchInit, FetchResponse } from "../../src/adapters/index.ts";
import type { ActionRequest } from "../../src/application/ports.ts";

const request: ActionRequest = {
  url: "https://api.example.com/actions",
  headers: { "Content-Type": "application/json", Authorization: "Bearer t0k3n" },
  body: '{"fractal":"1.0","action":{"name":"confirm","event_type":"on_tap","timestamp":"2026-11-17T03:45:00Z"}}',
};

/** A fake fetch that records its calls and answers `status` with `body`. */
function answering(status: number, body = "") {
  const calls: { url: string; init: FetchInit }[] = [];
  const fetch: FetchFunction = (url, init) => {
    calls.push({ url, init });
    const response: FetchResponse = { status, text: () => Promise.resolve(body) };
    return Promise.resolve(response);
  };
  return { fetch, calls };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("FetchActionSender", () => {
  it("POSTs the body to the url with the request's headers and never follows a redirect", async () => {
    const { fetch, calls } = answering(200, '{"fractal":"1.0","messages":[]}');
    await new FetchActionSender({ fetch }).send(request);
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe(request.url);
    expect(call?.init.method).toBe("POST");
    expect(call?.init.headers).toEqual(request.headers);
    expect(call?.init.body).toBe(request.body);
    expect(call?.init.redirect).toBe("manual");
    expect(call?.init.signal).toBeDefined();
  });

  it("returns the status and the body text of a 200", async () => {
    const { fetch } = answering(200, '{"fractal":"1.0","messages":[]}');
    await expect(new FetchActionSender({ fetch }).send(request)).resolves.toEqual({ status: 200, body: '{"fractal":"1.0","messages":[]}' });
  });

  it.each([
    [500, "boom"],
    [404, ""],
    [302, ""],
    // A browser's opaque redirect under redirect: "manual".
    [0, ""],
  ])("returns any other status as is: %i", async (status, body) => {
    const { fetch } = answering(status, body);
    await expect(new FetchActionSender({ fetch }).send(request)).resolves.toEqual({ status, body });
  });

  it("rejects when the fetch rejects (no answer)", async () => {
    const failure = new TypeError("Failed to fetch");
    const sender = new FetchActionSender({ fetch: () => Promise.reject(failure) });
    await expect(sender.send(request)).rejects.toBe(failure);
  });

  it("rejects when reading the body fails", async () => {
    const failure = new TypeError("network error");
    const sender = new FetchActionSender({ fetch: () => Promise.resolve({ status: 200, text: () => Promise.reject(failure) }) });
    await expect(sender.send(request)).rejects.toBe(failure);
  });

  it("rejects and aborts the request when no answer arrives within the timeout", async () => {
    vi.useFakeTimers();
    let signal: FetchInit["signal"] | undefined;
    const sender = new FetchActionSender({
      timeoutMs: 1000,
      fetch: (_url, init) => {
        signal = init.signal;
        return new Promise(() => undefined);
      },
    });
    const sent = sender.send(request);
    const outcome = expect(sent).rejects.toMatchObject({ name: "TimeoutError" });
    await vi.advanceTimersByTimeAsync(999);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await outcome;
    expect(signal?.aborted).toBe(true);
  });

  it("times out while the body is still being read", async () => {
    vi.useFakeTimers();
    const sender = new FetchActionSender({ timeoutMs: 500, fetch: () => Promise.resolve({ status: 200, text: () => new Promise(() => undefined) }) });
    const outcome = expect(sender.send(request)).rejects.toMatchObject({ name: "TimeoutError" });
    await vi.advanceTimersByTimeAsync(500);
    await outcome;
  });

  it("defaults to a 30 second timeout", async () => {
    vi.useFakeTimers();
    const sender = new FetchActionSender({ fetch: () => new Promise(() => undefined) });
    let settled = false;
    const outcome = sender.send(request).catch((error: unknown) => {
      settled = true;
      return error;
    });
    await vi.advanceTimersByTimeAsync(29_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(outcome).resolves.toMatchObject({ name: "TimeoutError" });
  });

  it("clears its timer once the answer arrives", async () => {
    vi.useFakeTimers();
    const { fetch } = answering(200, "{}");
    await new FetchActionSender({ fetch }).send(request);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears its timer when the fetch rejects", async () => {
    vi.useFakeTimers();
    await new FetchActionSender({ fetch: () => Promise.reject(new TypeError("offline")) }).send(request).catch(() => undefined);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("uses the global fetch by default, read when it sends", async () => {
    const { fetch, calls } = answering(200, "{}");
    const sender = new FetchActionSender();
    vi.stubGlobal("fetch", fetch);
    await expect(sender.send(request)).resolves.toEqual({ status: 200, body: "{}" });
    expect(calls).toHaveLength(1);
  });

  it("rejects when there is no fetch to send with", async () => {
    vi.stubGlobal("fetch", undefined);
    await expect(new FetchActionSender().send(request)).rejects.toThrow(/fetch/);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("refuses a timeout of %s", (timeoutMs) => {
    expect(() => new FetchActionSender({ timeoutMs })).toThrow(RangeError);
  });
});

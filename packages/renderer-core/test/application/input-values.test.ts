import { describe, expect, it } from "vitest";
import { InputValues } from "../../src/application/index.ts";

describe("InputValues", () => {
  it("has no snapshot while no input is registered, so the message omits values", () => {
    expect(new InputValues().snapshot()).toBeUndefined();
  });

  it("reads every input when the snapshot is taken, keyed by id, null included", () => {
    const values = new InputValues();
    let name = "Alex";
    values.register("passenger_name", () => name);
    values.register("newsletter", () => null);
    values.register("accept_terms", () => true);

    name = "Alex Rosario";

    expect(values.snapshot()).toEqual({ passenger_name: "Alex Rosario", newsletter: null, accept_terms: true });
  });

  it("returns a copy: a later change does not show in a snapshot already taken", () => {
    const values = new InputValues();
    let name = "Alex";
    values.register("passenger_name", () => name);

    const taken = values.snapshot();
    name = "Sam";

    expect(taken).toEqual({ passenger_name: "Alex" });
  });

  it("forgets an input once it unregisters, and has no snapshot when none is left", () => {
    const values = new InputValues();
    const unregister = values.register("passenger_name", () => "Alex");

    unregister();

    expect(values.snapshot()).toBeUndefined();
  });

  it("keeps the newer reader of a shared id when the older one unregisters", () => {
    const values = new InputValues();
    const older = values.register("passenger_name", () => "first");
    values.register("passenger_name", () => "second");

    older();

    expect(values.snapshot()).toEqual({ passenger_name: "second" });
  });
});

import type { InputValue } from "../domain/interaction/input-blocks.ts";

/**
 * The value an input block puts in an action's `values` (`@fractalio/spec` README, "Input blocks"),
 * defined with the input blocks in the domain (`inputValueOf`).
 */
export type { InputValue };

/** The values of a screen's inputs at one moment, keyed by block `id`. */
export type InputSnapshot = Readonly<Record<string, InputValue>>;

/** Reads the value an input holds right now. */
export type InputReader = () => InputValue;

/**
 * The inputs of the screen being shown, keyed by block `id`. It holds no copy of any value: each
 * input block registers a reader of its own state while it is on screen, so a snapshot always has
 * the values on display.
 *
 * Two inputs that share an `id` share one entry, which reads the one registered last.
 */
export class InputValues {
  private readonly readers = new Map<string, InputReader>();

  /**
   * Exposes the value of the input with `id` through `read` until the returned function is
   * called. Unregistering does nothing when another input registered the same `id` since.
   */
  register(id: string, read: InputReader): () => void {
    this.readers.set(id, read);
    return () => {
      if (this.readers.get(id) === read) this.readers.delete(id);
    };
  }

  /**
   * Reads every registered input now and returns a copy, so later changes do not show in it.
   * `undefined` when no input is registered: then an action message carries no `values`.
   */
  snapshot(): InputSnapshot | undefined {
    if (this.readers.size === 0) return undefined;
    const values: Record<string, InputValue> = {};
    for (const [id, read] of this.readers) values[id] = read();
    return values;
  }
}

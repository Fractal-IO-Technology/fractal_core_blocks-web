import type { Screen } from "@fractalio/spec";
import type { FiredEvent } from "../domain/events.ts";
import { blockInteraction, changes, inputValueOf } from "../domain/interaction/input-blocks.ts";
import type { BlockInteraction } from "../domain/interaction/input-blocks.ts";
import type { LooseData } from "../domain/values.ts";
import { blockAt, blockDataOf, blockIdOf, blocksOf, blockTypeOf, formatBlockPath, withBlockData } from "./block-tree.ts";
import type { BlockPath } from "./block-tree.ts";
import { InputValues } from "./input-values.ts";

/** A screen document: `{ fractal, screen_id?, data }`, `data` being its root block. */
export type ScreenDocument = Screen;

/** One block's state: the data patch merged over it, by its path. */
interface BlockPatch {
  readonly path: BlockPath;
  readonly data: LooseData;
}

/**
 * The state of a screen that speaks actions, without any UI framework: the document shown, the
 * state its blocks took from the user, the values of its inputs, and the events they fire. A host
 * (the React `FractalActionScreen`) draws `block` and turns gestures and edits into `interact`.
 *
 * Block state is data: each interaction (through the core's interaction helpers) gives the block it
 * hits a data patch, keyed by its path, and `block` is the document's root with the patches merged
 * over it, so a host draws a block's state with the same pure renderers as its initial one. Showing
 * another document drops every patch (Android `FIOCoreActionScreen`: a new screen starts from its own
 * initial values).
 *
 * Observers: `subscribe` hears every change of what is drawn, `onFire` every event an interaction
 * fires, after its patch, so the input values an action reads include the change that fired it.
 */
export class ActionScreenState {
  /** The screen's inputs: one reader per input block with an `id`, reading its current state. */
  readonly values = new InputValues();
  private source: ScreenDocument;
  private shown: ScreenDocument;
  private patches = new Map<string, BlockPatch>();
  /** The document's root block with the patches merged over it. */
  private drawn: unknown;
  private replacements = 0;
  private changeCount = 0;
  private readonly changeListeners = new Set<() => void>();
  private readonly fireListeners = new Set<(fired: FiredEvent) => void>();
  private unregisterInputs: Array<() => void> = [];

  constructor(document: ScreenDocument) {
    this.source = document;
    this.shown = document;
    this.drawn = document.data;
    this.registerInputs();
  }

  /** The document shown, as it came: the application's or a response's. */
  get document(): ScreenDocument {
    return this.shown;
  }

  /** The `screen_id` of the document shown, which actions carry; `undefined` when it has none. */
  get screenId(): string | undefined {
    return this.shown.screen_id;
  }

  /** The root block to draw: the document's, with every block's state merged over it. */
  get block(): unknown {
    return this.drawn;
  }

  /** How many times the document shown was replaced; a host keys its UI state on it, so it resets too. */
  get revision(): number {
    return this.replacements;
  }

  /** Changes on every change of what is drawn: a snapshot for a host's change detection. */
  get version(): number {
    return this.changeCount;
  }

  /**
   * Shows the document the application passes, unless it is equal (as JSON) to the one it passed
   * last, so a host can call this on every redraw. Returns whether it replaced the screen. It tells
   * no subscriber: the host calling it is already drawing.
   */
  show(document: ScreenDocument): boolean {
    if (document === this.source || jsonEqual(document, this.source)) return false;
    this.source = document;
    this.swap(document);
    return true;
  }

  /** Shows the screen a response brought: a new screen, whatever it holds. */
  replace(document: ScreenDocument): void {
    this.swap(document);
    this.notify();
  }

  /** Whether `interaction` on the block at `path` would post an event or change its state. */
  responds(path: BlockPath, interaction: BlockInteraction): boolean {
    return this.outcome(path, interaction) !== undefined;
  }

  /**
   * Applies `interaction` to the block at `path`: its new state, then the events it posts, each
   * fired with the block's `id`. Returns those events; none for a block that does not respond.
   */
  interact(path: BlockPath, interaction: BlockInteraction): readonly FiredEvent[] {
    const outcome = this.outcome(path, interaction);
    if (outcome === undefined) return [];
    if (outcome.patch !== undefined) this.patch(path, outcome.patch);
    const sourceBlockId = blockIdOf(blockAt(this.drawn, path));
    const fired = outcome.events.map((event): FiredEvent => (sourceBlockId === undefined ? { event } : { event, sourceBlockId }));
    for (const event of fired) for (const listener of [...this.fireListeners]) listener(event);
    return fired;
  }

  /** Calls `listener` on every change of what is drawn until the returned function is called. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  };

  /** Calls `listener` with every event an interaction fires until the returned function is called. */
  onFire(listener: (fired: FiredEvent) => void): () => void {
    this.fireListeners.add(listener);
    return () => this.fireListeners.delete(listener);
  }

  /** What `interaction` does to the block at `path`, or `undefined` when it changes nothing. */
  private outcome(path: BlockPath, interaction: BlockInteraction): { readonly patch?: LooseData; readonly events: readonly FiredEvent["event"][] } | undefined {
    const block = blockAt(this.drawn, path);
    const type = blockTypeOf(block);
    const data = blockDataOf(block);
    if (type === undefined || data === undefined) return undefined;
    const outcome = blockInteraction(type, data, interaction);
    const changed = changes(type, data, outcome.patch);
    if (!changed && outcome.events.length === 0) return undefined;
    return changed && outcome.patch !== undefined ? outcome : { events: outcome.events };
  }

  /** Merges `data` into the state of the block at `path` and draws the result. */
  private patch(path: BlockPath, data: LooseData): void {
    const key = formatBlockPath(path);
    this.patches.set(key, { path, data: { ...this.patches.get(key)?.data, ...data } });
    this.redraw();
    this.notify();
  }

  /** Shows `document` with no block state. */
  private swap(document: ScreenDocument): void {
    this.shown = document;
    this.patches = new Map();
    this.replacements += 1;
    this.redraw();
    this.registerInputs();
  }

  private redraw(): void {
    this.drawn = applyPatches(this.shown.data, this.patches.values());
    this.changeCount += 1;
  }

  /** One reader per input block with an `id`, reading its state from what is drawn now. */
  private registerInputs(): void {
    for (const unregister of this.unregisterInputs.splice(0)) unregister();
    for (const { path, type, data } of blocksOf(this.drawn)) {
      const id = typeof data.id === "string" ? data.id : undefined;
      if (id === undefined || inputValueOf(type, data) === undefined) continue;
      this.unregisterInputs.push(this.values.register(id, () => inputValueOf(type, blockDataOf(blockAt(this.drawn, path)) ?? {}) ?? null));
    }
  }

  private notify(): void {
    for (const listener of [...this.changeListeners]) listener();
  }
}

/** `root` with each patch merged over the data of the block at its path, in order. Pure. */
function applyPatches(root: unknown, patches: Iterable<BlockPatch>): unknown {
  let drawn = root;
  for (const { path, data } of patches) drawn = withBlockData(drawn, path, data);
  return drawn;
}

/** Whether `a` and `b` are the same JSON value (object key order ignored). */
function jsonEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => jsonEqual(item, b[index]));
  }
  const left = a as Readonly<Record<string, unknown>>;
  const right = b as Readonly<Record<string, unknown>>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => Object.hasOwn(right, key) && jsonEqual(left[key], right[key]));
}

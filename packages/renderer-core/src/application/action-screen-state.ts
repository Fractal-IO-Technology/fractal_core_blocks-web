import type { Screen } from "@fractalio/spec";
import { applicationFired } from "../domain/events.ts";
import type { ApplicationEvent, FiredEvent } from "../domain/events.ts";
import { blockInteraction, changes, inputValueKey, inputValueOf } from "../domain/interaction/input-blocks.ts";
import type { BlockInteraction } from "../domain/interaction/input-blocks.ts";
import { applySet } from "../domain/listen/index.ts";
import type { ListenScope, SetError } from "../domain/listen/index.ts";
import { obj } from "../domain/values.ts";
import type { LooseData } from "../domain/values.ts";
import type { BlockFailure } from "./block-failure.ts";
import { applyPatches, patchesAfterSet, patchesOutside } from "./block-patches.ts";
import type { BlockPatch } from "./block-patches.ts";
import { blockAt, blockDataOf, blockIdOf, blocksOf, blockTypeOf, formatBlockPath, withBlock } from "./block-tree.ts";
import type { BlockPath } from "./block-tree.ts";
import { InputValues } from "./input-values.ts";
import type { InputSnapshot } from "./input-values.ts";
import { runListeners } from "./listeners.ts";

/** A screen document: `{ fractal, screen_id?, data }`, `data` being its root block. */
export type ScreenDocument = Screen;

/**
 * An action the screen posts: the event it is for (`targetBlockId` set when a listening block asks
 * for it) and the input values read when that event fired.
 */
export interface ScreenAction {
  readonly fired: FiredEvent;
  readonly values: InputSnapshot | undefined;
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
 * Events (`@fractalio/spec` README, "Who receives an event"): an event a block fires, after its
 * patch so the input values read include the change that fired it, posts its own action unless it
 * is `local`, then every block that listens to it handles it in document order (`set` changes the
 * block's data, keeping what the user typed or chose; `request` posts one more action). An event the
 * application `post`s is handled by the listening blocks only. A `replace` message swaps one block.
 *
 * Observers: `subscribe` hears every change of what is drawn, `onFire` every event a block fires
 * (`local` ones included), `onAction` every action to post, in order, and `onBlockFailure` every
 * block that could not be changed as asked.
 */
export class ActionScreenState {
  /** The screen's inputs: one reader per input block with an `id`, reading its current state. */
  readonly values = new InputValues();
  private source: ScreenDocument;
  private shown: ScreenDocument;
  /** The document's root block with every `set` and `replace` applied: what the patches go over. */
  private base: unknown;
  private patches = new Map<string, BlockPatch>();
  /** The base with the patches merged over it. */
  private drawn: unknown;
  private replacements = 0;
  private changeCount = 0;
  private readonly changeListeners = new Set<() => void>();
  private readonly fireListeners = new Set<(fired: FiredEvent) => void>();
  private readonly actionListeners = new Set<(action: ScreenAction) => void>();
  private readonly failureListeners = new Set<(failure: BlockFailure) => void>();
  private unregisterInputs: Array<() => void> = [];

  constructor(document: ScreenDocument) {
    this.source = document;
    this.shown = document;
    this.base = document.data;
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

  /** The root block to draw: the document's, changed by listeners and `replace`, with every block's state merged over it. */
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
   * fired with the block's `id` and handled as the class describes. Returns those events; none for
   * a block that does not respond.
   */
  interact(path: BlockPath, interaction: BlockInteraction): readonly FiredEvent[] {
    const outcome = this.outcome(path, interaction);
    if (outcome === undefined) return [];
    if (outcome.patch !== undefined) this.patch(path, outcome.patch);
    const sourceBlockId = blockIdOf(blockAt(this.drawn, path));
    const fired = outcome.events.map((event): FiredEvent => (sourceBlockId === undefined ? { event } : { event, sourceBlockId }));
    for (const event of fired) this.handle(event, true);
    return fired;
  }

  /**
   * Handles an event the application posts into this screen: the blocks that listen to it handle
   * it, with `event.data` as the event's data. No action is posted for the event itself, and
   * `onFire` does not hear it.
   */
  post(event: ApplicationEvent): void {
    this.handle(applicationFired(event), false);
  }

  /**
   * Replaces the first block, in document order, whose `id` is `blockId` with `block`, whole: the
   * state the user gave the blocks inside it is dropped, every other block keeps its own. Returns
   * whether a block had that `id`; when none has it nothing changes and `onBlockFailure` hears it.
   */
  replaceBlock(blockId: string, block: unknown): boolean {
    const replaced = blocksOf(this.drawn).find((entry) => entry.data.id === blockId);
    if (replaced === undefined) {
      this.report({ kind: "block_not_found", blockId });
      return false;
    }
    this.change(withBlock(this.base, replaced.path, block), patchesOutside(this.patches, replaced.path));
    return true;
  }

  /** Calls `listener` on every change of what is drawn until the returned function is called. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  };

  /** Calls `listener` with every event a block fires (`local` ones included) until the returned function is called. */
  onFire(listener: (fired: FiredEvent) => void): () => void {
    return listen(this.fireListeners, listener);
  }

  /** Calls `listener` with every action the screen posts, in order, until the returned function is called. */
  onAction(listener: (action: ScreenAction) => void): () => void {
    return listen(this.actionListeners, listener);
  }

  /** Calls `listener` with every block that could not be changed as asked until the returned function is called. */
  onBlockFailure(listener: (failure: BlockFailure) => void): () => void {
    return listen(this.failureListeners, listener);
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

  /**
   * One event fired on this screen, `fromBlock` or posted by the application: the values are read
   * once, before anything changes; a block's event is heard by `onFire` and posts its own action
   * unless it is `local`; then the listeners run and post the actions they ask for.
   */
  private handle(fired: FiredEvent, fromBlock: boolean): void {
    const values = this.values.snapshot();
    if (fromBlock) {
      for (const listener of [...this.fireListeners]) listener(fired);
      if (fired.event.local !== true) this.emitAction({ fired, values });
    }
    const { requests, failures } = runListeners({ drawn: () => this.drawn, applySet: (path, set, scope) => this.applySetAt(path, set, scope) }, fired.event, values);
    for (const failure of failures) this.report(failure);
    for (const targetBlockId of requests) this.emitAction({ fired: targetBlockId === undefined ? fired : { ...fired, targetBlockId }, values });
  }

  /** Applies a listener's `set` to the block at `path`, keeping what the user typed or chose; the failure when it cannot. */
  private applySetAt(path: BlockPath, set: LooseData, scope: ListenScope): SetError | undefined {
    const node = blockAt(this.base, path);
    const type = blockTypeOf(node);
    const data = blockDataOf(node);
    if (type === undefined || data === undefined) return { code: "SET_TYPE_MISMATCH", message: "The listening block is not a block." };
    const result = applySet({ type, data }, set, scope);
    if (!result.ok) return result.error;
    const base = withBlock(this.base, path, { ...obj(node), data: result.block.data });
    const key = inputValueKey(type);
    const ownValueSet = key !== undefined && Object.hasOwn(set, key);
    this.change(base, patchesAfterSet(this.patches, this.drawn, base, path, ownValueSet));
    return undefined;
  }

  /** Merges `data` into the state of the block at `path` and draws the result. */
  private patch(path: BlockPath, data: LooseData): void {
    const key = formatBlockPath(path);
    this.patches.set(key, { path, data: { ...this.patches.get(key)?.data, ...data } });
    this.redraw();
    this.notify();
  }

  /** Draws `base` with `patches`, and tells subscribers: a block of the screen changed, the screen did not. */
  private change(base: unknown, patches: Map<string, BlockPatch>): void {
    this.base = base;
    this.patches = patches;
    this.redraw();
    this.registerInputs();
    this.notify();
  }

  /** Shows `document` with no block state. */
  private swap(document: ScreenDocument): void {
    this.shown = document;
    this.base = document.data;
    this.patches = new Map();
    this.replacements += 1;
    this.redraw();
    this.registerInputs();
  }

  private redraw(): void {
    this.drawn = applyPatches(this.base, this.patches);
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

  private emitAction(action: ScreenAction): void {
    for (const listener of [...this.actionListeners]) listener(action);
  }

  private report(failure: BlockFailure): void {
    for (const listener of [...this.failureListeners]) listener(failure);
  }
}

/** Adds `listener` to `listeners`; the returned function removes it. */
function listen<T>(listeners: Set<T>, listener: T): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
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

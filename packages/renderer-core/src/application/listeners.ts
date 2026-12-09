import type { BlockEvent } from "../domain/events.ts";
import { listensTo } from "../domain/listen/index.ts";
import type { ListenScope, SetError } from "../domain/listen/index.ts";
import type { LooseData } from "../domain/values.ts";
import type { BlockFailure } from "./block-failure.ts";
import { blockAt, blockIdOf, blocksOf } from "./block-tree.ts";
import type { BlockPath } from "./block-tree.ts";
import type { InputSnapshot } from "./input-values.ts";

/** The screen the listeners of an event run on. */
export interface ListeningScreen {
  /** The root block drawn now. */
  drawn(): unknown;
  /** Applies `set` to the block at `path` and redraws it; the failure, with nothing changed, when it cannot. */
  applySet(path: BlockPath, set: LooseData, scope: ListenScope): SetError | undefined;
}

/** What the listeners of one event did: the actions they ask for, in order, and the sets that failed. */
export interface ListenersOutcome {
  /** One per block that asked (`request`), in document order: the `id` of that block, `undefined` when it has none. */
  readonly requests: readonly (string | undefined)[];
  readonly failures: readonly BlockFailure[];
}

/**
 * Runs the listeners of `event` on `screen` (`@fractalio/spec` README, "Listening"): every block
 * with a `listens` entry of the same `event_id` and `event_type` handles it, in document order. A
 * block applies its matching entries' `set`s in the order it declares them, then asks for one
 * action however many of them `request` it. A failed `set` changes nothing and is reported; the
 * rest goes on. Each `set` reads `values` as they were when the event fired and the event's data.
 *
 * A `set` may rebuild what is inside its block (its `children`): blocks are looked up again after
 * it, and the walk goes on from the block after the one that changed, so a listener inside it is
 * handled as the block now on the screen, and no block handles the event twice.
 */
export function runListeners(screen: ListeningScreen, event: BlockEvent, values: InputSnapshot | undefined): ListenersOutcome {
  const scope: ListenScope = { values: { ...values }, event: { ...event.event_data } };
  const requests: (string | undefined)[] = [];
  const failures: BlockFailure[] = [];
  let blocks = blocksOf(screen.drawn());
  for (let index = 0; index < blocks.length; index += 1) {
    const listener = blocks[index];
    if (listener === undefined) break;
    const listens = listensTo(listener.data, event);
    let changed = false;
    for (const { set } of listens) {
      if (set === undefined) continue;
      const error = screen.applySet(listener.path, set, scope);
      if (error === undefined) changed = true;
      else failures.push(setFailure(error, blockIdOf(blockAt(screen.drawn(), listener.path))));
    }
    // Everything before this block is as it was, so the walk goes on from the same index.
    if (changed) blocks = blocksOf(screen.drawn());
    if (listens.some((listen) => listen.request)) requests.push(blockIdOf(blockAt(screen.drawn(), listener.path)));
  }
  return { requests, failures };
}

function setFailure(error: SetError, blockId: string | undefined): BlockFailure {
  return blockId === undefined ? { kind: "set_failed", error } : { kind: "set_failed", error, blockId };
}

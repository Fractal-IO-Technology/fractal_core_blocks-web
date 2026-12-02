import type { SetError } from "../domain/listen/index.ts";

/**
 * Why a block of the screen shown was not changed as asked. The block stays as it was and the rest
 * of the screen goes on; the application is told, as it is told of an `error` message.
 *
 * - `set_failed`: a listening block could not apply a `set` (`@fractalio/spec` README, "`set`");
 *   `error.code` is the protocol's `SET_PATH_NOT_FOUND`, `SET_NOT_TEXT`, `SET_FORMAT_INVALID` or
 *   `SET_TYPE_MISMATCH`, and `blockId` the listening block's `id`, absent when it has none.
 * - `block_not_found`: a `replace` message names a `blockId` no block of the screen has; the later
 *   messages of the response were still applied.
 */
export type BlockFailure =
  | { readonly kind: "set_failed"; readonly error: SetError; readonly blockId?: string }
  | { readonly kind: "block_not_found"; readonly blockId: string };

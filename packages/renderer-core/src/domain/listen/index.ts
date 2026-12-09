/**
 * Listening (`@fractalio/spec` README, "Listening"): which `listens` entries of a block an event
 * matches, and the pure `set` a listening block applies to itself. Running them over a screen is
 * the application layer's job (`ActionScreenState`).
 */
export { listensTo } from "./listens.ts";
export type { Listen } from "./listens.ts";
export { applySet } from "./set.ts";
export type { ListenScope, SetBlock, SetError, SetErrorCode, SetResult } from "./set.ts";

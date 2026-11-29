/**
 * @fractalio/renderer-core: the framework-free half of the Fractal IO web renderer.
 *
 * Layers, inner to outer (eslint.config.js enforces the direction):
 *
 * - `src/domain`: the render tree, one BlockRenderer strategy per block type and the open
 *   BlockRegistry. Pure functions of the screen JSON.
 * - `src/application`: use cases (post an action, apply a response, run listeners) and the
 *   ports they need (ActionSender, Clock, IconProvider, FontProvider).
 * - `src/adapters`: default implementations of those ports, such as a fetch-based ActionSender.
 *
 * The public API is whatever this file exports; nothing is exported yet.
 */
export {};

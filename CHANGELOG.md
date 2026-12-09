# Changelog

Both packages, `@fractalio/renderer-core` and `@fractalio/react`, always carry the same version. Below 1.0 a minor version may change the API.

## 0.4.0

Built against `@fractalio/spec` ^2.7.0 (protocol 1.0).

### @fractalio/renderer-core

- Listeners (the "Listening" section of the `@fractalio/spec` README): a block that declares `listens` changes keys of its own data (`set`, with `$value` and `$format`) or asks the backend for a new version of itself (`request`) when an event of the screen fires. `applySet` is the same rule as a pure function.
- An event declared `"local": true` posts no action. A `request` posts the event's action once more with `target_block_id`, and a response with a `replace` message swaps that one block; both were refused before.
- `EventBus` and `defaultEventBus`: the application posts events into a screen and observes the events its blocks fire.

### @fractalio/react

- `FractalActionScreen` runs the listeners of its screen. Before this version a block's `listens` were ignored.
- `FractalActionScreen` takes `events` (the `EventBus` it is on while mounted) and `onBlockFailure` (a `set` that failed, or a `replace` that names a block that is not on the screen).

## 0.3.0

Built against `@fractalio/spec` ^2.7.0 (protocol 1.0).

### @fractalio/renderer-core

- `responsive` (contract 2.7.0): 30 block types in `defaultRegistry`. The block draws nothing; the child of the screen's size is drawn in its place and its parent lays that child out.
- `BlockRegistry` has a `size` (the smallest one by default), and `forSize(size)` / `forWidth(width)` give the registry of another one.
- `BlockRenderer.standsFor` and `shownBlock(block, registry)`: a block that stands for one of its nested blocks.
- Requires `@fractalio/spec` ^2.7.0.

### @fractalio/react

- `FractalScreen` and `FractalActionScreen` take `width`, the width of the screen in points. Without it they draw the smallest size.

## 0.2.0

Built against `@fractalio/spec` ^2.5.0 (protocol 1.0).

### @fractalio/renderer-core

- `avatar` and `avatar_group` (contract 2.5.0): 29 block types in `defaultRegistry`.
- Requires `@fractalio/spec` ^2.5.0.
- Not in this version: listeners (spec 2.4.0). An action never carries `target_block_id`, and a response with a `replace` message is refused as `invalid_response`.

### @fractalio/react

- `FractalScreen` draws `avatar` and `avatar_group`. A picture that fails, or that loaded before hydration, is handled as an error or a load.
- `FractalScreen` stays hook-free, so it still renders in Server Components.

## 0.1.0

The first release. Built against `@fractalio/spec` ^2.3.2 (protocol 1.0).

### @fractalio/renderer-core

- `renderBlock` and `defaultRegistry`: all 27 block types of the contract, one `BlockRenderer` strategy each, in an open, immutable `BlockRegistry` (`with`, `of`). Each strategy answers its own layout questions; the layout kernel names no block type.
- `blueprintPart` and `blueprintScreenStyle`: the blueprint appearance (structure only).
- Actions: `ActionSession` (one action at a time, in firing order; an answer is applied whole or not at all), `FetchActionSender` (POST, no redirects followed, 30 s timeout), `systemClock`, `InputValues`, the response commands `screen`, `navigate` and `error` in a `ResponseCommandRegistry`, and interaction helpers that turn gestures and edits into the events a block declares.
- `ActionScreenState` and `connectActionSession`: a screen's block state as data patches, read by the action session.

### @fractalio/react

- `FractalScreen`: draws a screen's root block from presentational atoms; hook-free, so it renders on the server. `FRACTAL_STYLES` holds the press, hover and blueprint marks; `renderBlockFrame` decorates each block's frame; icons through the `IconProvider` port, `LucideIcons` by default.
- `FractalActionScreen`: takes taps, double taps, long presses, toggles, typing and menus, posts the events a block declares and applies the answer, like Android's `FIOCoreActionScreen`.

### Checks

- Every screen and layout probe of the spec's conformance suite draws the same render tree and markup as the Fractal composer's preview it was migrated from.
- CI lays every screen out in Chromium and fails when the layout gets further from the iOS goldens than the committed baseline (41/48 screens match on macOS, 27/48 on Linux, whose fonts differ).

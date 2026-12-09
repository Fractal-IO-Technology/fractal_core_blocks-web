# fractal_core_blocks-web

The Fractal IO renderer for the web. It draws Fractal screens, the JSON that `@fractalio/spec` defines, the way the iOS and Android renderers do.

| Package | What it is |
| --- | --- |
| `@fractalio/renderer-core` | Framework-free TypeScript. It turns a screen into a render tree and runs the protocol's actions. No React, no DOM. |
| `@fractalio/react` | React components that draw that render tree. |

Status: 0.x, so a minor version may change the API (see `CHANGELOG.md`). Each package has its own README, the page npm shows. `@fractalio/renderer-core` exports the render tree types, the `BlockRenderer` strategy with its optional `BlockLayout`, the open `BlockRegistry` (whose `layout` answers what a parent asks about a child) and `renderBlock`; `defaultRegistry` renders all 30 block types of the contract. `blueprintPart` draws any part as its blueprint (structure only, in blueprint ink), as the composer's blueprint appearance does. The render model moved here block by block from the Fractal composer, behind snapshots that prove the output stayed the same. `@fractalio/react` draws a screen with `FractalScreen` (see below).

```ts
import { BlockRegistry, ROOT_CONTEXT, defaultRegistry, renderBlock } from "@fractalio/renderer-core";

// A block type of your own: one strategy, added to a new registry.
const registry = defaultRegistry.with({
  type: "badge",
  render: (data) => ({ kind: "box", style: { padding: 4 }, children: [{ kind: "text", style: {}, runs: [{ text: String(data.label) }] }] }),
});

renderBlock({ type: "badge", data: { label: "New" } }, ROOT_CONTEXT, registry);

// Its layout, optional: what a parent asks about it. This one fills a bounded width, as a divider does,
// so a column holding it is greedy across; a type without a layout never fills.
const withMeter = registry.with({
  type: "meter",
  layout: { fill: () => ({ w: true, h: false }) },
  render: (data, context, fill) => ({ kind: "box", style: { flex: fill.w ? "1 1 0px" : "0 1 auto" }, children: [] }),
});
```

Each strategy answers its own layout questions (`fill`, `fixedMain`, `hasNoBaseline`, `scrollsAlong`, `holdsPinInput`, `packs`, `flexChild`, `hugsChild`); the layout kernel asks them through the registry's `Layout` and names no block type. `renderBlock` passes that `Layout` to `render` as its fourth argument, so a renderer that calls another one (a built-in it wraps, say) passes it on. A renderer that replaces a built-in type in a registry built with `BlockRegistry.of` keeps that type's layout only if it carries it, for example `{ ...defaultRegistry.get("text"), render: myText }` or `layout: defaultRegistry.get("text")?.layout`.

## Drawing a screen in React

`FractalScreen` draws a screen's root block JSON as the Fractal composer's preview does, from small presentational atoms (`BoxAtom`, `TextAtom`, `ImageAtom`, `IconAtom`, and each slot drawn as its block). It is hook-free, so it renders on the server too, in a React Server Components host as well: the only state it keeps is an `avatar` picture's load (`screen/picture.tsx`), and every module of the package that calls a hook (that one, `FractalActionScreen` and its dropdown menu) starts with `"use client"`, which a test enforces.

```tsx
import { FRACTAL_STYLES, FractalScreen } from "@fractalio/react";

<>
  {/* Once per page: press and hover overlays and the blueprint outline. */}
  <style>{FRACTAL_STYLES}</style>
  <FractalScreen block={screen.data} />
</>;
```

| Prop | Default | What it does |
| --- | --- | --- |
| `block` | required | The screen's root block (`{ type, data }`). |
| `registry` | `defaultRegistry` | The renderers to draw with; add a block type of your own with `defaultRegistry.with(...)`. |
| `appearance` | `"render"` | `"blueprint"` keeps the layout and draws only the structure; draw it inside `blueprintScreenStyle(...)`. |
| `icons` | `LucideIcons` | The `IconProvider` that draws each glyph from its SF Symbol name; an icon part with a `fallback` (an `avatar`'s `person`) asks for that name when the provider does not know its own, and one with a `fill` (the `avatar` verified seal, Lucide `badge-check`) is drawn filled. An `avatar` with a picture shows its initials or glyph until the picture loads, then only the picture; one that fails keeps them and draws no broken-image mark, nor does a failed badge picture. |
| `renderBlockFrame` | a `div` | `(info, children) => ReactNode`: draws each block's frame. `info` holds the block's `key`, `type`, `id`, `path`, `part` and the frame `props` to spread, so an editor can add selection or drop targets without a wrapper element. |

The package has no CSS framework: press and hover states are `data-fio-*` attributes (`data-fio-press`, `data-fio-state-layer`, `data-fio-bar`, `data-fio-bar-layer`, `data-fio-blueprint`), and `FRACTAL_STYLES` is the stylesheet that shows them. Put the string in a `<style>` element or in your own CSS bundle. Without it the layout is the same, but overlays stay hidden and the blueprint has no outlines.

`FractalScreen` draws every input in its static state: a `pin_input`'s field is read-only, a `search` bar shows its line, a `dropdown_menu` is drawn closed. To take typing, taps and menus, draw the screen with `FractalActionScreen`.

### Responsive screens

A `responsive` block shows the child declared for the width of the screen. `FractalScreen` stays hook-free, so the width is a prop: without it the screen draws its smallest size (what a server draws), and a new width draws it again. Measure the element the screen is drawn in:

```tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { FractalScreen } from "@fractalio/react";

export function SizedScreen({ block }: { block: unknown }) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>();
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width));
    if (frame.current !== null) observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={frame}>
      <FractalScreen block={block} width={width} />
    </div>
  );
}
```

The child that leaves is unmounted and the one that enters is mounted, each with its own path in the document (`children.1.expanded`); the `responsive` block itself has no frame. `FractalActionScreen` takes the same `width`.

## A screen that posts actions in React

`FractalActionScreen` draws a screen document and speaks the protocol's actions for it, like Android's `FIOCoreActionScreen`. Its blocks take taps, double taps and long presses; a `check_box` and a `bell_toggle` toggle; an `avatar` and an `avatar_group` take a tap and no other gesture (a tap on a child with an `on_tap` reaches that child only, any other tap in the group reaches the group's); a `text_field`, a `search` bar and a `pin_input` take typing (Enter submits); a `dropdown_menu` opens its menu, filters it while you type when `request_focus_on_tap` is on, and selects. Every event a block declares posts an action with the screen's input values, and the answer is applied.

```tsx
import { FRACTAL_STYLES, FractalActionScreen } from "@fractalio/react";

<>
  <style>{FRACTAL_STYLES}</style>
  <FractalActionScreen
    document={screen} // { fractal, screen_id?, data }
    actions={{ url: "https://api.example.com/fractal/actions", headers: () => ({ Authorization: `Bearer ${token()}` }) }}
    onNavigate={(screenId) => router.push(`/screens/${screenId}`)}
    onError={(code, message) => toast(message)}
    onFailure={(failure) => console.warn(failure.kind)}
  />
</>;
```

| Prop | Default | What it does |
| --- | --- | --- |
| `document` | required | The screen to show. Another document (not equal, as JSON, to the last one passed) is shown with no block state. |
| `actions` | required | `{ url, headers?, sender?, clock? }`: where actions go, the headers asked for on every request, the `ActionSender` (default `FetchActionSender`) and the `Clock` (default `systemClock`). A new `url`, `sender` or `clock` starts a new queue. |
| `onNavigate` | required | `(screenId) => void`: a `navigate` message; your app opens that screen. |
| `onError` | required | `(code, message) => void`: an `error` message. The screen stays. |
| `onFailure` | required | `(failure) => void`: an action got no valid answer (`no_response`, `unexpected_status`, `invalid_response`); nothing was applied. |
| `onBlockFailure` | none | `(failure) => void`: a block was not changed as asked: a listener's `set` failed (`set_failed`, with the spec's `SET_*` code) or a `replace` names a block that is not on the screen (`block_not_found`). The block stays as it was. |
| `onEvent` | none | `(fired) => void`: sees every event a block fires (`local` ones included), before its actions are queued. |
| `events` | `defaultEventBus` | The `EventBus` the screen is on while mounted: your app posts events into it and observes the events its blocks fire (see [Listening](#listening)). |
| `registry`, `icons`, `renderBlockFrame` | as `FractalScreen` | The same as on `FractalScreen`. A frame decorator receives the gesture handlers in `info.props`, so spread them on the frame element. |

- **Block state is data.** A tick, a typed text or a selection is a patch over the block's data in the core's `ActionScreenState`, so the screen draws it with the same renderers, and `values` reads it when an event fires. A `screen` message from a response, or a new `document`, starts from its own initial values.
- **Gestures follow Flutter.** The innermost block that declares a gesture takes it. A tap waits 300 ms only when the block also declares `on_double_tap`; a press held 500 ms is an `on_large_tap`, and its release is not a tap. A disabled block posts nothing.
- **One queue per mounted screen.** One action is in flight at a time, in firing order. Unmounting drops the actions not sent yet and ignores the answer in flight; StrictMode's second mount gets a fresh queue.
- **Blocks listen.** A block that declares `listens` changes itself (`set`) or asks the backend (`request`) when another block's event fires, or when your app posts one on `events`; a `replace` answer redraws only that block. An event declared `"local": true` posts no action of its own.

```tsx
import { EventBus } from "@fractalio/renderer-core";

const events = new EventBus(); // or leave `events` out: every screen shares `defaultEventBus`
events.observe(({ event }) => {
  if (event.event_id === "add_to_cart") events.post({ event_id: "cart_changed", event_type: "on_change", data: { count: cart.add() } });
});

<FractalActionScreen document={screen} actions={actions} events={events} onBlockFailure={(failure) => console.warn(failure.kind)} {...handlers} />;
```

- **Web deviation.** A `text_field` takes typing through a transparent input over its frame, as a `pin_input` does, so the field keeps drawing its own text and decoration; the caret is not drawn.

## Posting actions

When a block fires an event it declares in `events[]`, the renderer posts an action message to your backend and applies the answer (the "Actions" section of the `@fractalio/spec` README). The core does this without React:

```ts
import { ActionSession, FetchActionSender, InputValues, gestureEvents, systemClock } from "@fractalio/renderer-core";

const values = new InputValues();
const session = new ActionSession({
  url: "https://api.example.com/fractal/actions", // app configuration, never read from a screen
  headers: () => ({ Authorization: `Bearer ${token()}` }), // called for every request
  sender: new FetchActionSender(), // POST, no redirects followed, 30 s timeout
  clock: systemClock,
  values, // every input block with an id registers a reader of its current value
  screenId: () => shown.screen_id,
  target: { showScreen: (document) => show(document), replaceBlock: (blockId, block) => swap(blockId, block), navigate: (screenId) => open(screenId), error: (code, message) => alert(message) },
  onFailure: (failure) => console.warn(failure.kind),
});

values.register("guests", () => guestsField.value);
for (const event of gestureEvents(button.data, "on_tap")) session.fire({ event, sourceBlockId: "confirm" });
```

- **One at a time, in order.** `fire` reads the values, the screen id and the time when the event fires, then queues the message. Each answer is applied before the next message is sent. `dispose()` drops what is still queued.
- **The answer is applied whole or not at all.** It must be a `200` with a valid response. A `screen` message replaces the whole screen, `replace` one block (`target.replaceBlock`), `navigate` and `error` go to your `target`. Anything else is a failure: `no_response`, `unexpected_status` or `invalid_response`, and nothing is applied.
- **Interaction helpers** turn a gesture or an edit into the events a block declares and its new value: `gestureEvents`, `checkBoxToggle`, `bellToggleTap`, `textFieldEdit`, `textFieldSubmit`, `pinInputEdit`, `searchTap`, `searchEdit`, `searchSubmit`, `dropdownMenuSelect`. Only the first declared event of each type is posted, as on iOS and Android, and `event_data` travels unchanged as the action's `context`.
- **Your own transport and handlers.** Any `ActionSender` can replace `FetchActionSender`. `commands: ResponseCommandRegistry.of(...)` changes how a message kind is applied; a new kind needs the contract first, since every response is checked against the spec's schema.

## Listening

A block can react to an event another block fires, or one your app posts, without either knowing the other (the "Listening" section of the `@fractalio/spec` README). The block that fires declares the event as always; the block that reacts declares `listens`:

```json
{ "type": "column", "data": { "children": [
  { "type": "text_field", "data": { "id": "name" } },
  { "type": "text_button", "data": { "text": "Greet", "events": [{ "event_id": "hello_greet", "event_type": "on_tap", "local": true }] } },
  { "type": "text", "data": { "id": "greeting", "text": "Hello.",
      "listens": [{ "event_id": "hello_greet", "event_type": "on_tap", "set": { "text": { "$format": "Hello, {values.name}." } } }] } }
] } }
```

`ActionScreenState` runs it without React. Connect it to an `ActionSession` for the actions and to an `EventBus` for your app's events:

```ts
import { ActionScreenState, EventBus, FetchActionSender, connectActionSession, connectEventBus, systemClock } from "@fractalio/renderer-core";

const state = new ActionScreenState({ fractal: "1.0", screen_id: "home", data: column }); // the column above
const connection = connectActionSession(state, {
  url: "https://api.example.com/fractal/actions",
  sender: new FetchActionSender(),
  clock: systemClock,
  onNavigate: (screenId) => open(screenId),
  onError: (code, message) => alert(message),
  onFailure: (failure) => console.warn(failure.kind),
  onBlockFailure: (failure) => console.warn(failure.kind), // a set that failed, a replace of a block that is not there
});
const events = new EventBus(); // or defaultEventBus, shared by every screen on display
const leave = connectEventBus(state, events);

// A host (FractalActionScreen) turns typing and taps into interactions.
state.interact([{ key: "children", index: 0 }], { kind: "edit", text: "Joni" });
state.interact([{ key: "children", index: 1 }], { kind: "gesture", gesture: "on_tap" }); // the greeting reads "Hello, Joni.", nothing is posted

// Your app posts into the screen "home" (leave `{ screenId }` out for every screen); its listeners handle it.
events.post({ event_id: "hello_greet", event_type: "on_tap" }, { screenId: "home" });
```

- **Who receives an event.** The backend, with the event's own action, unless it is `local`; then every block of the screen with a `listens` entry of the same `event_id` and `event_type`, in document order; and your app, through `events.observe(...)`. An event your app posts reaches the listening blocks only: no action of its own.
- **`set`** changes keys of the listening block's own data: a literal, `{ "$value": "values.name" }` or `{ "$format": "Hello, {event.name}." }`, reading the input values when the event fired and the event's data. It keeps what the user typed or chose in an input with an `id` unless it names that input's value key (`text`, `value` for a `pin_input`, `is_checked`, `is_on`, `initial_selection`). A failure (`SET_PATH_NOT_FOUND`, `SET_NOT_TEXT`, `SET_FORMAT_INVALID`, `SET_TYPE_MISMATCH`) changes nothing and goes to `onBlockFailure`. `applySet` is the same rule as a pure function.
- **`request`** posts the event's action once more for the listening block, with `target_block_id`, after the event's own and in document order, through the same one-at-a-time queue. The backend usually answers with a `replace` message, which swaps that block whole and leaves the rest of the screen, its inputs included, as it is.
- **Unknown keys.** A `set` that only adds a key this renderer does not know is applied, as the README asks of a renderer; the spec's reference `applySet` refuses it. Three cases of `set-cases.json` differ for that reason only (`S.unknown-key`, `S.set-key-named-like-a-binding`, `S.set-key-named-like-a-format`), as on iOS.

## Architecture

The dependency rule points inward, and `eslint.config.js` enforces it:

```text
@fractalio/react  ->  @fractalio/renderer-core (public entry only)

renderer-core:  adapters  ->  application  ->  domain
```

- **domain**: the render tree, one renderer strategy per block type (with the layout its parent asks about), and an open block registry.
- **application**: use cases (post an action, apply a response, run listeners, the application's `EventBus`) and the ports they need.
- **adapters**: default implementations of those ports, such as a `fetch`-based action sender.

`test/boundaries.test.ts` proves each restriction.

## Migration gate

`test/render-snapshots/` holds the Fractal composer's render tree of every screen and layout probe of the `@fractalio/spec` conformance suite, recorded with `node scripts/check-render-snapshots.ts --update` in fractal-composer. `test/render-snapshots.test.ts` walks each tree next to its screen and checks that every block whose type `defaultRegistry` renders produces exactly the recorded part, in both appearances: `render`, and `blueprint` through `blueprintPart`. A block type moves here only when it passes. Each block also has recorded cases from the composer's own `renderBlock` (`packages/renderer-core/test/blocks/`) for what the screens do not reach. The snapshots belong to one spec version; bumping `@fractalio/spec` means re-recording them in the composer first.

`packages/react/test/screen/markup/` holds the composer `Wireframe`'s static markup of the same screens, in both appearances. `markup-gate.test.tsx` checks that `FractalScreen` draws the same markup after a documented normalization (editor-only attributes dropped, Tailwind state classes mapped to `data-fio-*` attributes, attributes sorted), and fails on any other difference.

## Layout gate

`layout-gate/` checks where the blocks land. `npm run layout` draws every screen and layout probe of the installed `@fractalio/spec` conformance suite with the built `FractalScreen` (static markup in the screen's device canvas, with `FRACTAL_STYLES` and no other stylesheet), lays them out in Chromium through Playwright at 390 x 844, measures each block's border box and compares it with the iOS goldens (`compareLayout` from `@fractalio/spec/layout`, within the suite's `tolerance.json`).

The gate is "not worse than the baseline": `layout-gate/baseline/<platform>.json` holds, for each screen, how many blocks may differ from the goldens. A run fails when a screen differs in more blocks, or has no baseline (a new screen of the suite). A screen that improves passes and is listed; run `npm run layout -- --update-baseline` and commit the file to keep the gain. Baselines are per platform because text is laid out with the machine's fonts: `-apple-system` is SF on macOS, as on iOS, while a Linux runner falls back to another font. CI runs the `linux` baseline in the `layout` job and uploads the measured layout, in the goldens' format, for the spec's cross-platform report, plus the baseline that run would write.

Run it after `npm run build`. `CHROME_PATH` points it at a local Chrome instead of Playwright's Chromium (`npx playwright install chromium`); `FIO_LAYOUT_OUT` names a directory for the measured layout.

## Develop

Node 24 and npm.

```bash
npm install
npm run check
```

`check` builds both packages, typechecks, lints and runs the Vitest projects (`renderer-core`, `react`, `repository`, `layout-gate`). Run the tests alone with `npm test`.

## Release

Both packages always carry the same version, and `@fractalio/react` depends on that exact core version.

1. On a branch: add the version's section to `CHANGELOG.md`, set `version` in both `packages/*/package.json` and `@fractalio/react`'s `@fractalio/renderer-core` dependency to it, and run `npm install` so the lockfile follows. Merge it to `main`.
2. Only for the first version of a package, by hand, from `main`: npm trusts a workflow only for a package that already exists. Run `npm run check`, then publish the core first so the React package never points at a missing version (npm asks for the account's second factor):

   ```bash
   npm publish -w @fractalio/renderer-core --access public
   ```

   ```bash
   npm publish -w @fractalio/react --access public
   ```

   Then, on npmjs.com, add a trusted publisher to each package: GitHub Actions, repository `Fractal-IO-Technology/fractal_core_blocks-web`, workflow `publish.yml`. Push the tag `v<version>` too, so the release has its tag; the workflow finds both versions already on npm and skips them.
3. Every later version: push the tag `v<version>` on `main`. `publish.yml` checks that the tag matches both versions and the dependency, runs `check` and publishes through trusted publishing, with no token.

## License

Apache-2.0

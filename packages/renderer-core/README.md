# @fractalio/renderer-core

The framework-free core of the Fractal IO web renderer. It turns a Fractal screen (the JSON that [`@fractalio/spec`](https://www.npmjs.com/package/@fractalio/spec) defines) into a render tree laid out the way the iOS and Android renderers lay it out, and it runs the protocol's actions. No React, no DOM: draw the tree with [`@fractalio/react`](https://www.npmjs.com/package/@fractalio/react), or with your own adapter.

```bash
npm install @fractalio/renderer-core
```

## Render a block

`defaultRegistry` renders all 30 block types of the contract, one strategy per type. It draws for the smallest screen size; `defaultRegistry.forWidth(width)` (or `forSize(size)`) gives the registry of another one, which is what a `responsive` block chooses its child by. Add a type of your own with `with(...)`, which returns a new registry:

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

## Post actions

When a block fires an event it declares, `ActionSession` posts an action message to your backend, one at a time, and applies the answer whole or not at all:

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

## More

The [repository README](https://github.com/Fractal-IO-Technology/fractal_core_blocks-web#readme) documents the layout questions a strategy answers, the blueprint appearance, interaction helpers, custom transports and response handlers, and the architecture. Versions below 1.0 may change the API in a minor release; see the [changelog](https://github.com/Fractal-IO-Technology/fractal_core_blocks-web/blob/main/CHANGELOG.md).

## License

Apache-2.0

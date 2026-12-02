# fractal_core_blocks-web

The Fractal IO renderer for the web. It draws Fractal screens, the JSON that `@fractalio/spec` defines, the way the iOS and Android renderers do.

| Package | What it is |
| --- | --- |
| `@fractalio/renderer-core` | Framework-free TypeScript. It turns a screen into a render tree and runs actions and listeners. No React, no DOM. |
| `@fractalio/react` | React components that draw that render tree. |

Status: in migration. `@fractalio/renderer-core` exports the render tree types, the `BlockRenderer` strategy, the open `BlockRegistry` and `renderBlock`; `defaultRegistry` renders the block types that have moved so far: `divider`, `spacer`, `text`, `icon`, `image`, `icon_button`, `check_box`, `text_button`, `bell_toggle`, `column`, `row`, `padding`, `expanded`, `flexible`, `container`, `card`, `single_child_scroll`, `grid`, `list`, `list_section`, `list_row`, `search`, `text_field` and `dropdown_menu`. The render model moves here block by block from the Fractal composer, behind snapshots that prove the output stays the same. `@fractalio/react` exports nothing yet.

```ts
import { BlockRegistry, ROOT_CONTEXT, defaultRegistry, renderBlock } from "@fractalio/renderer-core";

// A block type of your own: one strategy, added to a new registry.
const registry = defaultRegistry.with({
  type: "badge",
  render: (data) => ({ kind: "box", style: { padding: 4 }, children: [{ kind: "text", style: {}, runs: [{ text: String(data.label) }] }] }),
});

renderBlock({ type: "badge", data: { label: "New" } }, ROOT_CONTEXT, registry);
```

## Architecture

The dependency rule points inward, and `eslint.config.js` enforces it:

```text
@fractalio/react  ->  @fractalio/renderer-core (public entry only)

renderer-core:  adapters  ->  application  ->  domain
```

- **domain**: the render tree, one renderer strategy per block type, and an open block registry.
- **application**: use cases (post an action, apply a response, run listeners) and the ports they need.
- **adapters**: default implementations of those ports, such as a `fetch`-based action sender.

`test/boundaries.test.ts` proves each restriction.

## Migration gate

`test/render-snapshots/` holds the Fractal composer's render tree of every screen and layout probe of the `@fractalio/spec` conformance suite, recorded with `node scripts/check-render-snapshots.ts --update` in fractal-composer. `test/render-snapshots.test.ts` walks each tree next to its screen and checks that every block whose type `defaultRegistry` renders produces exactly the recorded part. A block type moves here only when it passes. Each block also has recorded cases from the composer's own `renderBlock` (`packages/renderer-core/test/blocks/`) for what the screens do not reach. The snapshots belong to one spec version; bumping `@fractalio/spec` means re-recording them in the composer first.

## Develop

Node 24 and npm.

```bash
npm install
npm run check
```

`check` builds both packages, typechecks, lints and runs the Vitest projects (`renderer-core`, `react`, `repository`). Run the tests alone with `npm test`.

## Release

Push a tag `v<version>`. Both packages carry that version, and `@fractalio/react` depends on that exact core version. `publish.yml` checks this, runs `check` and publishes through npm trusted publishing, with no token. The first version of each package is published by hand.

## License

Apache-2.0

# fractal_core_blocks-web

The Fractal IO renderer for the web. It draws Fractal screens, the JSON that `@fractalio/spec` defines, the way the iOS and Android renderers do.

| Package | What it is |
| --- | --- |
| `@fractalio/renderer-core` | Framework-free TypeScript. It turns a screen into a render tree and runs actions and listeners. No React, no DOM. |
| `@fractalio/react` | React components that draw that render tree. |

Status: scaffold. Neither package exports anything yet. The render model moves here block by block from the Fractal composer, behind snapshots that prove the output stays the same.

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

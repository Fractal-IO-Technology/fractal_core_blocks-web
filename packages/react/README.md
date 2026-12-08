# @fractalio/react

React components for Fractal IO screens: they draw the render tree of [`@fractalio/renderer-core`](https://www.npmjs.com/package/@fractalio/renderer-core), so a Fractal screen (the JSON that [`@fractalio/spec`](https://www.npmjs.com/package/@fractalio/spec) defines) looks on the web as it does on iOS and Android. React 19; icons through `lucide-react` by default. Render with `react-dom` (in the browser or with `react-dom/server`) or any other React 19 renderer.

```bash
npm install @fractalio/react lucide-react react
```

## Draw a screen

`FractalScreen` is presentational and hook-free, so it renders on the server too. Include `FRACTAL_STYLES` once per page for the press and hover states:

```tsx
import { FRACTAL_STYLES, FractalScreen } from "@fractalio/react";

<>
  {/* Once per page: press and hover overlays and the blueprint outline. */}
  <style>{FRACTAL_STYLES}</style>
  <FractalScreen block={screen.data} />
</>;
```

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

## Take input and post actions

`FractalActionScreen` draws a screen document, takes taps, typing and menus, posts every event a block declares to your backend and applies the answer:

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

## More

The [repository README](https://github.com/Fractal-IO-Technology/fractal_core_blocks-web#readme) lists every prop, the gesture rules, custom block types, icon providers and frame decorators. Versions below 1.0 may change the API in a minor release; see the [changelog](https://github.com/Fractal-IO-Technology/fractal_core_blocks-web/blob/main/CHANGELOG.md).

## License

Apache-2.0

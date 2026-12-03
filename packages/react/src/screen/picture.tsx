"use client";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";
import type { BoxPart, ImagePart } from "@fractalio/renderer-core";
import { BoxAtom, ImageAtom } from "./atoms.tsx";

/**
 * The client side of an `avatar`'s pictures: the only part of `FractalScreen`'s screen drawing that
 * keeps state, so everything else stays hook-free and a Server Components host can render a screen.
 * Both components take serializable props (parts) and server-drawn nodes, never functions.
 */

/**
 * A picture that is not drawn once it has failed (`dropOnError`), so no browser broken-image mark
 * shows; a new `src` tries again. `onLoad` and `onError` tell a host (`PictureHost`) what happened.
 */
export function FailableImage({ part, onLoad, onError }: { readonly part: ImagePart; readonly onLoad?: () => void; readonly onError?: () => void }): ReactElement | null {
  // The `src` that failed.
  const [failed, setFailed] = useState<string | undefined>(undefined);
  if (failed === part.src) return null;
  const fail = (): void => {
    setFailed(part.src);
    onError?.();
  };
  return (
    <ImageAtom
      part={part}
      onLoad={onLoad}
      onError={fail}
      // A picture the browser finished before the markup was hydrated (a server-rendered page) sends
      // no event: a complete one with pixels has loaded, a complete one without has failed.
      imgRef={(img) => {
        if (img === null || !img.complete) return;
        if (img.naturalWidth > 0) onLoad?.();
        else fail();
      }}
    />
  );
}

/**
 * An avatar's content layer with a picture (`pictureHost`): `before` (the initials or the glyph)
 * shows until the picture's load event, then only the picture, so its transparent pixels show the
 * fill; a picture that fails keeps `before`. The load state is the loaded `src`, so a new picture
 * starts over; markup drawn without it (server rendering) keeps `before`. `after` draws over the
 * picture.
 */
export function PictureHost({ part, picture, before, after }: { readonly part: BoxPart; readonly picture: ImagePart; readonly before: ReactNode; readonly after: ReactNode }): ReactElement {
  const [loaded, setLoaded] = useState<string | undefined>(undefined);
  return (
    <BoxAtom part={part}>
      {loaded === picture.src ? null : before}
      <FailableImage part={picture} onLoad={() => setLoaded(picture.src)} onError={() => setLoaded(undefined)} />
      {after}
    </BoxAtom>
  );
}

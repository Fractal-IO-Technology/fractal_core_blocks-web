import { useState } from "react";
import type { ReactNode } from "react";
import { blueprintPart, renderBlock } from "@fractalio/renderer-core";
import type { BlockRegistry, BoxPart, PreviewAppearance, RenderContext, RenderPart } from "@fractalio/renderer-core";
import type { IconProvider } from "../icon-provider.ts";
import { BoxAtom, IconAtom, ImageAtom, PinField, TextAtom } from "./atoms.tsx";
import type { BlockFrameInfo, BlockFrameProps, RenderBlockFrame } from "./block-frame.tsx";
import { blockIdOf, blockTypeOf, formatBlockPath, slotBlock } from "./block-path.ts";
import type { BlockPath } from "./block-path.ts";
import { SearchField } from "./input-atoms.tsx";
import type { ScreenInteraction } from "./screen-interaction.ts";
import { frameStateAttributes } from "./state-attributes.ts";

/** What every block of a screen is drawn with, fixed for the whole screen. */
export interface ScreenSettings {
  readonly registry: BlockRegistry;
  readonly appearance: PreviewAppearance;
  readonly icons: IconProvider;
  readonly renderBlockFrame: RenderBlockFrame;
  /** Makes the blocks interactive (`FractalActionScreen`); absent, every block draws its static state. */
  readonly interaction?: ScreenInteraction;
}

interface BlockViewProps {
  readonly block: unknown;
  readonly path: BlockPath;
  readonly context: RenderContext;
  readonly settings: ScreenSettings;
}

/**
 * One block: the core's render model for it in `context` (blueprinted in the blueprint appearance),
 * drawn part by part inside its frame. Nothing when the registry renders nothing for it.
 */
export function BlockView({ block, path, context, settings }: BlockViewProps): ReactNode {
  const rendered = renderBlock(block, context, settings.registry);
  const type = blockTypeOf(block);
  if (rendered === null || type === undefined) return null;
  const blueprint = settings.appearance === "blueprint";
  const part = blueprint ? blueprintPart(rendered) : rendered;
  const id = blockIdOf(block);
  const key = formatBlockPath(path);

  const renderParts = (parts: readonly RenderPart[]): ReactNode[] =>
    parts.map((child, index) => <PartView key={partKey(child, index, path)} part={child} block={block} path={path} settings={settings} />);

  const body = renderParts(part.children);
  const field = blueprint ? undefined : part.pinField;
  const { interaction } = settings;
  if (field !== undefined) body.push(<PinField key="pin-field" field={field} onEdit={interaction === undefined ? undefined : (text) => interaction.edit(path, text)} />);

  const info: BlockFrameInfo = { key, type, id, path, block, part, appearance: settings.appearance, props: frameProps(part, type, id, blueprint), renderParts };
  return interaction === undefined ? settings.renderBlockFrame(info, body) : interaction.frame(info, body);
}

/** The frame element's props of a block drawn as `part`. */
function frameProps(part: BoxPart, type: string, id: string | undefined, blueprint: boolean): BlockFrameProps {
  const props: BlockFrameProps = {
    style: part.style,
    title: blueprint ? (id === undefined ? type : `${type} · ${id}`) : part.title,
    // A progress bar role lives on a box inside the frame (a stat_progress_track bar), never on a frame.
    role: part.role === "progressbar" ? undefined : part.role,
    "aria-disabled": part.ariaDisabled,
    // A check_box (S28) or bell_toggle (S29) frame's state and name.
    "aria-checked": part.ariaChecked,
    "aria-label": part.ariaLabel,
    // A read-only search bar (S27, Flutter readOnly).
    "aria-readonly": part.ariaReadonly,
    ...frameStateAttributes(part, blueprint),
  };
  // A dropdown_menu (S26 D1) is a button that opens its menu, drawn closed; a blueprint draws no menu.
  if (blueprint || part.menu === undefined) return props;
  return { ...props, role: props.role === "button" ? "button" : undefined, "aria-haspopup": "listbox", "aria-expanded": false };
}

/** A slot's key is its child's path, so a block keeps its state when its siblings change. */
function partKey(part: RenderPart, index: number, path: BlockPath): string | number {
  return part.kind === "slot" ? formatBlockPath([...path, part.index === undefined ? { key: part.key } : { key: part.key, index: part.index }]) : index;
}

interface PartViewProps {
  readonly part: RenderPart;
  /** The block the part belongs to, whose slots it resolves. */
  readonly block: unknown;
  readonly path: BlockPath;
  readonly settings: ScreenSettings;
}

/** The part dispatcher: each part kind to its atom; a box draws its children through it (Composite), a slot draws its block. */
function PartView({ part, block, path, settings }: PartViewProps): ReactNode {
  switch (part.kind) {
    case "box":
      if (part.pictureHost === true) return <PictureHostView part={part} block={block} path={path} settings={settings} />;
      return (
        <BoxAtom part={part}>
          {part.children.map((child, index) => (
            <PartView key={partKey(child, index, path)} part={child} block={block} path={path} settings={settings} />
          ))}
        </BoxAtom>
      );
    case "text": {
      // An editable, enabled search bar takes typing only on an interactive screen.
      const { interaction } = settings;
      if (interaction !== undefined && part.searchInput !== undefined) {
        return <SearchField field={part.searchInput} style={part.style} onEdit={(text) => interaction.edit(path, text)} onSubmit={() => interaction.submit(path)} />;
      }
      return <TextAtom part={part} />;
    }
    case "image":
      return <ImageAtom part={part} />;
    case "icon":
      return <IconAtom part={part} icons={settings.icons} />;
    case "slot": {
      const segment = part.index === undefined ? { key: part.key } : { key: part.key, index: part.index };
      const child = slotBlock(block, segment);
      return child === undefined ? null : <BlockView block={child} path={[...path, segment]} context={part.context} settings={settings} />;
    }
  }
}

/**
 * An avatar's content layer with a picture (`pictureHost`): the initials or the glyph show until the
 * picture's load event, then only the picture, so its transparent pixels show the fill; a picture
 * that fails keeps them. The load state is the loaded `src`, so a new picture starts over; markup
 * drawn without it (server rendering) keeps the initials.
 */
function PictureHostView({ part, block, path, settings }: PartViewProps & { readonly part: BoxPart }): ReactNode {
  const [loaded, setLoaded] = useState<string | undefined>(undefined);
  const pictureIndex = part.children.findIndex((child) => child.kind === "image");
  const picture = part.children[pictureIndex];
  const replaced = picture?.kind === "image" && loaded === picture.src ? pictureIndex : 0;
  return (
    <BoxAtom part={part}>
      {part.children.map((child, index) =>
        index < replaced ? null : (
          <PictureHostChild key={partKey(child, index, path)} child={child} block={block} path={path} settings={settings} onPicture={child === picture && child.kind === "image" ? { load: () => setLoaded(child.src), fail: () => setLoaded(undefined) } : undefined} />
        ),
      )}
    </BoxAtom>
  );
}

function PictureHostChild({ child, block, path, settings, onPicture }: Omit<PartViewProps, "part"> & { readonly child: RenderPart; readonly onPicture: { readonly load: () => void; readonly fail: () => void } | undefined }): ReactNode {
  if (onPicture !== undefined && child.kind === "image") return <ImageAtom part={child} onLoad={onPicture.load} onError={onPicture.fail} />;
  return <PartView part={child} block={block} path={path} settings={settings} />;
}

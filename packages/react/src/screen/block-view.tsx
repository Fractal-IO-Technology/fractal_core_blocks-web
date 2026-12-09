import type { ReactNode } from "react";
import { blueprintPart, renderBlock, shownBlock } from "@fractalio/renderer-core";
import type { BlockRegistry, BoxPart, PreviewAppearance, RenderContext, RenderPart } from "@fractalio/renderer-core";
import type { IconProvider } from "../icon-provider.ts";
import { BoxAtom, IconAtom, ImageAtom, PinField, TextAtom } from "./atoms.tsx";
import type { BlockFrameInfo, BlockFrameProps, RenderBlockFrame } from "./block-frame.tsx";
import { blockIdOf, blockTypeOf, formatBlockPath, slotBlock } from "./block-path.ts";
import type { BlockPath } from "./block-path.ts";
import { SearchField } from "./input-atoms.tsx";
import { FailableImage, PictureHost } from "./picture.tsx";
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
 * drawn part by part inside its frame. Nothing when the registry renders nothing for it. A block
 * that stands for another one (a `responsive`) has no frame: the block it shows is drawn here, in
 * the same context, with its own path in the document.
 */
export function BlockView({ block, path, context, settings }: BlockViewProps): ReactNode {
  const shown = shownBlock(block, settings.registry);
  if (shown.keys.length > 0) {
    return shown.block === undefined ? null : <BlockView block={shown.block} path={[...path, ...shown.keys.map((key) => ({ key }))]} context={context} settings={settings} />;
  }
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
      return part.dropOnError === true ? <FailableImage part={part} /> : <ImageAtom part={part} />;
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
 * An avatar's content layer with a picture (`pictureHost`): the parts before the picture (the initials
 * or the glyph) and after it are drawn here, the load state in `PictureHost`, a client module.
 */
function PictureHostView({ part, block, path, settings }: PartViewProps & { readonly part: BoxPart }): ReactNode {
  const at = part.children.findIndex((child) => child.kind === "image");
  const picture = part.children[at];
  const parts = (from: number, to: number): ReactNode[] =>
    part.children.slice(from, to).map((child, offset) => <PartView key={partKey(child, from + offset, path)} part={child} block={block} path={path} settings={settings} />);
  if (picture?.kind !== "image") return <BoxAtom part={part}>{parts(0, part.children.length)}</BoxAtom>;
  return <PictureHost part={part} picture={picture} before={parts(0, at)} after={parts(at + 1, part.children.length)} />;
}

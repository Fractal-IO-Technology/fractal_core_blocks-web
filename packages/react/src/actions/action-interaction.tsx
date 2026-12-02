import type { ReactNode } from "react";
import { blockDataOf, dropdownMenuView, isEnabled, textFieldText } from "@fractalio/renderer-core";
import type { ActionScreenState, BlockInteraction, BlockPath } from "@fractalio/renderer-core";
import type { BlockFrameInfo, RenderBlockFrame } from "../screen/block-frame.tsx";
import { TextFieldInput } from "../screen/input-atoms.tsx";
import type { TextFieldInputModel } from "../screen/input-atoms.tsx";
import type { ScreenInteraction } from "../screen/screen-interaction.ts";
import { DropdownMenuFrame } from "./dropdown-menu-frame.tsx";
import type { GestureRecognizer } from "./gesture-recognizer.ts";

const TAP: BlockInteraction = { kind: "gesture", gesture: "on_tap" };
const DOUBLE_TAP: BlockInteraction = { kind: "gesture", gesture: "on_double_tap" };
const LONG_PRESS: BlockInteraction = { kind: "gesture", gesture: "on_large_tap" };

/**
 * The interaction of an action screen (the Adapter from the screen's `ScreenInteraction` port to
 * the core's `ActionScreenState`): every gesture and edit becomes `state.interact`, which patches
 * the block and fires its events. Frames are drawn by `renderBlockFrame` (Decorator): the gestures
 * join the frame props, a `dropdown_menu` opens, a `text_field` takes typing.
 */
export function actionInteraction(state: ActionScreenState, gestures: GestureRecognizer, renderBlockFrame: RenderBlockFrame): ScreenInteraction {
  /** `callback` when `interaction` does something to the block at `path`, else `undefined`. */
  const when = (path: BlockPath, interaction: BlockInteraction): (() => void) | undefined =>
    state.responds(path, interaction) ? () => void state.interact(path, interaction) : undefined;

  const frame = (info: BlockFrameInfo, children: ReactNode[]): ReactNode => {
    const { path } = info;
    const data = blockDataOf(info.block) ?? {};
    const menu = dropdownMenuView(info.part);
    if (menu !== undefined) {
      return (
        <DropdownMenuFrame
          // A new selection restarts the typed text from its label.
          key={menu.query?.text}
          info={info}
          view={menu}
          closed={children}
          frame={renderBlockFrame}
          disabled={!isEnabled(data)}
          onSelect={(value) => state.interact(path, { kind: "select", value })}
        />
      );
    }
    const handlers = gestures.handlers(info.key, { tap: when(path, TAP), doubleTap: when(path, DOUBLE_TAP), longPress: when(path, LONG_PRESS) });
    const props = handlers === undefined ? info.props : { ...info.props, ...handlers };
    if (info.type !== "text_field") return renderBlockFrame({ ...info, props }, children);
    // The field's input lies over the whole frame, which places it.
    const input = <TextFieldInput key="text-field-input" field={textFieldInput(data)} onEdit={(text) => edit(path, text)} onSubmit={() => submit(path)} />;
    return renderBlockFrame({ ...info, props: { ...props, style: { position: "relative", ...props.style } } }, [...children, input]);
  };

  const edit = (path: BlockPath, text: string): void => void state.interact(path, { kind: "edit", text });
  const submit = (path: BlockPath): void => void state.interact(path, { kind: "submit" });

  return { frame, edit, submit };
}

/** What a `text_field`'s input shows: its text, its label (else hint) and its `config` state. */
function textFieldInput(data: Readonly<Record<string, unknown>>): TextFieldInputModel {
  const decoration = recordOf(data.decoration);
  const config = recordOf(data.config);
  const name = [decoration?.label_text, decoration?.hint_text].find((value): value is string => typeof value === "string" && value !== "");
  return { value: textFieldText(data), label: name ?? "Text field", password: config?.is_password === true, enabled: isEnabled(data), readOnly: config?.read_only === true };
}

function recordOf(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : undefined;
}

/**
 * @fractalio/react: the React half of the Fractal IO web renderer. Presentational atoms draw the
 * render tree that @fractalio/renderer-core builds; containers wire its use cases to React.
 *
 * The public API is whatever this file exports.
 */
export type { IconProps, IconProvider } from "./icon-provider.ts";
export { LucideIcons } from "./icons/lucide.tsx";
export { FractalScreen } from "./screen/fractal-screen.tsx";
export type { FractalScreenProps } from "./screen/fractal-screen.tsx";
export { BoxAtom, IconAtom, ImageAtom, PinField, TextAtom } from "./screen/atoms.tsx";
export { SearchField, TextFieldInput } from "./screen/input-atoms.tsx";
export type { EditCallbacks, TextFieldInputModel } from "./screen/input-atoms.tsx";
export { defaultBlockFrame } from "./screen/block-frame.tsx";
export type { BlockFrameInfo, BlockFrameProps, FrameHandlers, RenderBlockFrame } from "./screen/block-frame.tsx";
export { FractalActionScreen } from "./actions/fractal-action-screen.tsx";
export type { ActionConfig, FractalActionScreenProps } from "./actions/fractal-action-screen.tsx";
export { formatBlockPath } from "./screen/block-path.ts";
export type { BlockPath, BlockPathSegment } from "./screen/block-path.ts";
export type { StateAttributes } from "./screen/state-attributes.ts";
export { FRACTAL_STYLES } from "./screen/styles.ts";

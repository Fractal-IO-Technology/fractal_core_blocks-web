/**
 * The application layer of the core: the use cases that speak the protocol's actions and listeners
 * (`@fractalio/spec` README, "Actions" and "Listening") and the ports they need. It depends on the
 * domain and on its own ports only; adapters implement the ports.
 */
export type { ActionFailure } from "./action-failure.ts";
export { ACTION_PROTOCOL_VERSION, buildActionMessage } from "./action-message.ts";
export type { ActionMessageInput } from "./action-message.ts";
export { ActionScreenState } from "./action-screen-state.ts";
export type { ScreenAction, ScreenDocument } from "./action-screen-state.ts";
export { connectActionSession } from "./action-screen-session.ts";
export type { ActionScreenConnection, ActionScreenSessionOptions } from "./action-screen-session.ts";
export { ActionSession } from "./action-session.ts";
export type { ActionSessionOptions } from "./action-session.ts";
export type { BlockFailure } from "./block-failure.ts";
export { blockAt, blockDataOf, blockIdOf, blocksOf, blockTypeOf, formatBlockPath, isWithin, slotBlock, withBlock, withBlockData } from "./block-tree.ts";
export { connectEventBus, defaultEventBus, EventBus } from "./event-bus.ts";
export type { BusEvent, EventBusAttachment, EventBusScreen } from "./event-bus.ts";
export type { BlockEntry, BlockPath, BlockPathSegment } from "./block-tree.ts";
export { InputValues } from "./input-values.ts";
export { runListeners } from "./listeners.ts";
export type { ListeningScreen, ListenersOutcome } from "./listeners.ts";
export type { InputReader, InputSnapshot, InputValue } from "./input-values.ts";
export type { ActionReply, ActionRequest, ActionSender, Clock } from "./ports.ts";
export { parseResponse, SUPPORTED_MAJOR } from "./response.ts";
export type { ParsedResponse, ResponseMessage } from "./response.ts";
export {
  defaultResponseCommands,
  errorHandler,
  navigateHandler,
  planResponse,
  replaceHandler,
  ResponseCommandRegistry,
  screenHandler,
} from "./response-commands.ts";
export type { ResponseCommand, ResponseCommandHandler, ResponsePlan, ResponseTarget } from "./response-commands.ts";

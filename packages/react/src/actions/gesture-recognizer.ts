import type { MouseEvent, PointerEvent } from "react";
import type { FrameHandlers } from "../screen/block-frame.tsx";

/** What a block does on each gesture; an absent one is a gesture the block does not take. */
export interface GestureCallbacks {
  readonly tap?: () => void;
  readonly doubleTap?: () => void;
  readonly longPress?: () => void;
}

/** Flutter `kDoubleTapTimeout`: how long a tap waits for a second one when a double tap is declared. */
export const DOUBLE_TAP_TIMEOUT_MS = 300;
/** Flutter `kLongPressTimeout`: how long a press is held before it is a long press. */
export const LONG_PRESS_TIMEOUT_MS = 500;

type Timer = ReturnType<typeof setTimeout>;

/**
 * Tells taps, double taps and long presses apart on the frames of one screen, as Flutter's
 * `GestureDetector` does: a tap waits {@link DOUBLE_TAP_TIMEOUT_MS} only when the block also takes a
 * double tap, and a press held {@link LONG_PRESS_TIMEOUT_MS} is a long press whose release is not a
 * tap. A block that takes a gesture keeps it from the blocks around it (the innermost wins); one
 * that takes none lets it through. Hook-free: one instance serves every frame, keyed by block.
 */
export class GestureRecognizer {
  private readonly waitingTaps = new Map<string, Timer>();
  private readonly presses = new Map<string, Timer>();
  private readonly longPressed = new Set<string>();

  /** The frame handlers of the block `key` for `callbacks`; `undefined` when it takes no gesture. */
  handlers(key: string, { tap, doubleTap, longPress }: GestureCallbacks): FrameHandlers | undefined {
    if (tap === undefined && doubleTap === undefined && longPress === undefined) return undefined;
    const release = (): void => {
      this.clear(this.presses, key);
    };
    return {
      onClick: (event: MouseEvent<HTMLElement>) => {
        // The release of a long press is not a tap.
        if (this.longPressed.delete(key)) {
          event.stopPropagation();
          return;
        }
        if (tap === undefined) return;
        event.stopPropagation();
        if (doubleTap === undefined) {
          tap();
          return;
        }
        // The second click of a double tap: the double click that follows posts it.
        if (this.clear(this.waitingTaps, key)) return;
        this.waitingTaps.set(
          key,
          setTimeout(() => {
            this.waitingTaps.delete(key);
            tap();
          }, DOUBLE_TAP_TIMEOUT_MS),
        );
      },
      ...(doubleTap === undefined
        ? {}
        : {
            onDoubleClick: (event: MouseEvent<HTMLElement>) => {
              event.stopPropagation();
              this.clear(this.waitingTaps, key);
              doubleTap();
            },
          }),
      ...(longPress === undefined
        ? {}
        : {
            onPointerDown: (event: PointerEvent<HTMLElement>) => {
              if (event.button !== 0) return;
              event.stopPropagation();
              this.clear(this.presses, key);
              this.presses.set(
                key,
                setTimeout(() => {
                  this.presses.delete(key);
                  this.longPressed.add(key);
                  longPress();
                }, LONG_PRESS_TIMEOUT_MS),
              );
            },
            onPointerUp: release,
            onPointerLeave: release,
            onPointerCancel: release,
          }),
    };
  }

  /** Drops every waiting tap and held press: the screen they were on is gone. */
  cancel(): void {
    for (const timer of [...this.waitingTaps.values(), ...this.presses.values()]) clearTimeout(timer);
    this.waitingTaps.clear();
    this.presses.clear();
    this.longPressed.clear();
  }

  /** Stops the timer of `key` in `timers`; whether there was one. */
  private clear(timers: Map<string, Timer>, key: string): boolean {
    const timer = timers.get(key);
    if (timer === undefined) return false;
    clearTimeout(timer);
    timers.delete(key);
    return true;
  }
}

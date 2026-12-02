import type { Clock } from "../application/ports.ts";

/** The `Clock` that reads the machine's time: the default for action timestamps. */
export const systemClock: Clock = { now: () => new Date() };

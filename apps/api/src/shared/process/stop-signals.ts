// The entry points load this file before anything else, so it must not import anything.

export const STOP_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

// Nothing was started yet, so there is nothing to close.
const exit = () => process.exit(0);

/** Without a handler, a signal that arrives while the modules load would kill the process. */
export function exitOnStopSignals(): void {
  for (const signal of STOP_SIGNALS) process.once(signal, exit);
}

/** Call it after adding the final handlers, so that there is always one in place. */
export function keepRunningOnStopSignals(): void {
  for (const signal of STOP_SIGNALS) process.off(signal, exit);
}

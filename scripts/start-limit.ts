const DEFAULT_SECONDS = 5 * 60;

/**
 * How long scripts/up.ts waits for the services. It has its own file because importing up.ts, as a
 * test would, starts the environment.
 */
export function readStartLimitSeconds(env: NodeJS.ProcessEnv): number {
  // The tests of the environment use a shorter limit.
  return Number(env.UP_TIMEOUT_SECONDS) || DEFAULT_SECONDS;
}

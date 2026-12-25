import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { PinoLogger } from 'nestjs-pino';

// The logger keeps the id inside itself. This is what code that stores it can read.
const storage = new AsyncLocalStorage<string>();

/** Runs the work, and everything it waits for, with the id in the context and in every record. */
export function runWithCorrelationId<T>(
  logger: PinoLogger,
  correlationId: string,
  work: () => T,
): T {
  return storage.run(correlationId, () =>
    logger.runInContext(work, { bindings: { correlationId } }),
  );
}

/** A new one outside a request, as in a script. */
export function getCorrelationId(): string {
  return storage.getStore() ?? randomUUID();
}

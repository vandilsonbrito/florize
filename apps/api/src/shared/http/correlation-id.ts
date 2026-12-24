import { randomUUID } from 'node:crypto';

/** Links every record of the same request, from the web to the api. */
export const CORRELATION_ID_HEADER = 'X-Correlation-Id';

const VALID_ID = /^[A-Za-z0-9-]{1,64}$/;

/** Keeps the received id when it is safe to write in the logs. Creates one otherwise. */
export function resolveCorrelationId(received?: string): string {
  return received !== undefined && VALID_ID.test(received) ? received : randomUUID();
}

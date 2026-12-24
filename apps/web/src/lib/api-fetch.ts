import { randomUUID } from 'node:crypto';
import { headers } from 'next/headers';
import { cache } from 'react';

const CORRELATION_ID_HEADER = 'X-Correlation-Id';
// The same rule as in the api, which would replace anything else.
const VALID_ID = /^[A-Za-z0-9-]{1,64}$/;

const DEFAULT_API_URL = 'http://localhost:3001';
// The api takes up to 4 seconds to notice that the database does not answer.
const TIMEOUT_MS = 5_000;

/** Kept for the whole page, so that all of its calls to the api share one id. */
const getCorrelationId = cache(async (): Promise<string> => {
  const received = (await headers()).get(CORRELATION_ID_HEADER);
  return received !== null && VALID_ID.test(received) ? received : randomUUID();
});

/** Calls the api from the server of the web, with the id that links the records of both. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const requestHeaders = new Headers(init.headers);
  requestHeaders.set(CORRELATION_ID_HEADER, await getCorrelationId());

  return fetch(`${process.env.API_URL ?? DEFAULT_API_URL}${path}`, {
    ...init,
    headers: requestHeaders,
    signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
  });
}

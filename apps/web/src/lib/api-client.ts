/** What the api refused. */
export interface ApiFailure {
  code: string;
  /** The fields to fix, as in `{ path: 'email', code: 'REQUIRED' }`. */
  fields: { path: string; code: string }[];
  /** Seconds to wait before the next attempt, when there is a limit. */
  retryAfter: number;
  /** What the screen shows about the refusal, as how many are reserved. */
  details?: Record<string, unknown>;
}

// More than the api takes to give up on a database that does not answer.
const TIMEOUT_MS = 15_000;

const NO_ANSWER: ApiFailure = { code: 'SERVICE_UNAVAILABLE', fields: [], retryAfter: 0 };

/** Where the person goes when the access ended with the page open. */
const PAGE_AFTER_LOST_ACCESS = new Map([
  ['UNAUTHENTICATED', '/entrar?sessao=encerrada'],
  ['NO_ACTIVE_STORE', '/sem-loja'],
]);

/**
 * Calls the api from the browser. Returns what went wrong, or `null` when it worked. Who needs the
 * body of the answer gets it in `onBody`.
 */
export async function sendToApi(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  values?: object,
  onBody?: (body: unknown) => void,
  headers?: Record<string, string>,
): Promise<ApiFailure | null> {
  const failure = await send(method, path, values, onBody, headers).catch(() => NO_ANSWER);

  const nextPage = failure && PAGE_AFTER_LOST_ACCESS.get(failure.code);
  if (nextPage) window.location.assign(nextPage);
  return failure;
}

async function send(
  method: string,
  path: string,
  values?: object,
  onBody?: (body: unknown) => void,
  headers?: Record<string, string>,
): Promise<ApiFailure | null> {
  const response = await fetch(path, {
    method,
    headers: { ...(values && { 'Content-Type': 'application/json' }), ...headers },
    ...(values && { body: JSON.stringify(values) }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) return readFailure(response);
  if (onBody) onBody(await response.json());
  return null;
}

/** Without the api, what answers in its place is not in its format. */
async function readFailure(response: Response): Promise<ApiFailure> {
  const body = (await response.json()) as Partial<ApiFailure> | null;
  if (typeof body?.code !== 'string') return NO_ANSWER;

  return {
    code: body.code,
    fields: body.fields ?? [],
    ...(body.details && { details: body.details }),
    retryAfter: Number(response.headers.get('Retry-After') ?? 0),
  };
}

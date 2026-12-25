import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendToApi } from './api-client';
import { getFailureMessage } from './error-messages';

const TRY_AGAIN = 'Não foi possível entrar agora. Tente de novo.';

describe('sendToApi', () => {
  const fetchApi = vi.fn<typeof fetch>();
  const openPage = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchApi);
    vi.stubGlobal('window', { location: { assign: openPage } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  function answer(status: number, body?: object, headers?: Record<string, string>) {
    fetchApi.mockResolvedValue(new Response(body && JSON.stringify(body), { status, headers }));
  }

  it('sends the values as JSON and answers null when the api accepts them', async () => {
    answer(204);

    const failure = await sendToApi('POST', '/api/v1/session', { email: 'marina@exemplo.com' });

    expect(failure).toBeNull();
    const [path, request] = fetchApi.mock.calls[0] ?? [];
    expect(path).toBe('/api/v1/session');
    expect(request).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email":"marina@exemplo.com"}',
    });
  });

  it('CONF-03 gives the body of the answer to who asks for it', async () => {
    answer(200, { name: 'Casa Jacinta' });
    const onBody = vi.fn();

    expect(await sendToApi('PUT', '/api/v1/store/settings', {}, onBody)).toBeNull();
    expect(onBody).toHaveBeenCalledExactlyOnceWith({ name: 'Casa Jacinta' });
  });

  it('gives the code and the fields of a refusal', async () => {
    const fields = [
      { path: 'slug', code: 'SLUG_TAKEN' },
      { path: 'email', code: 'EMAIL_TAKEN' },
    ];
    answer(409, { code: 'SLUG_TAKEN', message: 'Conflict', fields });

    expect(await sendToApi('POST', '/api/v1/signup', {})).toMatchObject({
      code: 'SLUG_TAKEN',
      fields,
    });
    expect(openPage).not.toHaveBeenCalled();
  });

  it('AUTH-19 gives the seconds to wait', async () => {
    answer(429, { code: 'TOO_MANY_ATTEMPTS', message: 'Wait' }, { 'Retry-After': '61' });

    expect(await sendToApi('POST', '/api/v1/session', {})).toEqual({
      code: 'TOO_MANY_ATTEMPTS',
      fields: [],
      retryAfter: 61,
    });
  });

  it.each([
    ['AUTH-22 a plain text', () => Promise.resolve(new Response('Internal', { status: 500 }))],
    ['AUTH-22 a network failure', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['AUTH-22 no answer in time', () => Promise.reject(new DOMException('', 'TimeoutError'))],
    ['AUTH-22 JSON of someone else', () => Promise.resolve(Response.json(null, { status: 502 }))],
    [
      'AUTH-56 a database that is off',
      () =>
        Promise.resolve(
          Response.json({ code: 'SERVICE_UNAVAILABLE', message: 'x' }, { status: 503 }),
        ),
    ],
  ])('%s becomes the same error, which asks to try again', async (_, respond) => {
    fetchApi.mockImplementation(respond);

    const failure = await sendToApi('POST', '/api/v1/session', {});

    expect(failure).toEqual({ code: 'SERVICE_UNAVAILABLE', fields: [], retryAfter: 0 });
    expect(failure && getFailureMessage(failure, 'entrar')).toBe(TRY_AGAIN);
  });

  it.each([
    ['AUTH-33 a session that ended', 401, 'UNAUTHENTICATED', '/entrar?sessao=encerrada'],
    ['a membership that ended', 403, 'NO_ACTIVE_STORE', '/sem-loja'],
  ])('%s leads to another page', async (_, status, code, page) => {
    answer(status, { code, message: 'No' });

    expect(await sendToApi('PATCH', '/api/v1/store', {})).toMatchObject({ code });
    expect(openPage).toHaveBeenCalledExactlyOnceWith(page);
  });

  it('AUTH-16 a wrong password stays in the page', async () => {
    answer(401, { code: 'INVALID_CREDENTIALS', message: 'No' });

    expect(await sendToApi('POST', '/api/v1/session', {})).toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(openPage).not.toHaveBeenCalled();
  });
});

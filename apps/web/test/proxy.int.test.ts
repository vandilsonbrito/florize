import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SESSION_HEADER } from './fake-api';
import { startWeb } from './web-server';

describe('forwarding to the api', () => {
  const api = new FakeApi();
  let browser: TestBrowser;

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => api.reset());

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  it('AUTH-24 gives the browser the cookie of the api, and the api the cookie of the browser', async () => {
    const page = await browser.openPage();

    const status = await page.evaluate(async () => {
      const response = await fetch('/api/v1/session', { method: 'POST', body: '{}' });
      await fetch('/api/v1/me');
      return response.status;
    });

    expect(status).toBe(204);
    expect(await page.context().cookies()).toMatchObject([
      { path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    ]);
    expect(api.received('GET /api/v1/me')[0]?.headers.cookie).toBe(SESSION_HEADER);
  });

  it('AUTH-32 sends the body, the Origin and the correlation id without a change', async () => {
    const page = await browser.openPage();
    const body = JSON.stringify({ email: 'marina@exemplo.com', password: '  flor é flor  ' });

    await page.evaluate(
      (body) =>
        fetch('/api/v1/session?from=test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Correlation-Id': 'from-the-browser-1' },
          body,
        }),
      body,
    );

    expect(api.requests).toHaveLength(1);
    expect(api.requests[0]).toMatchObject({
      route: 'POST /api/v1/session?from=test',
      headers: {
        origin: browser.url,
        'content-type': 'application/json',
        'x-correlation-id': 'from-the-browser-1',
      },
      body,
    });
  });

  it('returns the status, the headers and the body of a refusal', async () => {
    const body = { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts' };
    api.answer('POST /api/v1/session', { status: 429, headers: { 'Retry-After': '61' }, body });

    const response = await fetch(`${browser.url}/api/v1/session`, { method: 'POST' });

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('61');
    expect(await response.json()).toEqual(body);
  });

  it('reads the address of the api when it starts, and not at build time', async () => {
    const otherApi = new FakeApi();
    await otherApi.start();
    try {
      const otherWeb = await startWeb({ API_URL: otherApi.url });
      await fetch(`${otherWeb}/api/v1/me`);
    } finally {
      otherApi.stop();
    }

    expect(otherApi.received('GET /api/v1/me')).toHaveLength(1);
    expect(api.requests).toEqual([]);
  });

  it('keeps every other address in the web', async () => {
    expect((await fetch(`${browser.url}/healthz`)).status).toBe(200);
    expect((await fetch(`${browser.url}/apis`)).status).toBe(404);

    expect(api.requests).toEqual([]);
  });
});

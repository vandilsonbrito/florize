import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { proxy } from '../src/proxy';

const PATH = '/api/v1/invitation-links/SECRET/account';

const post = () =>
  new NextRequest(`http://web.test${PATH}`, {
    method: 'POST',
    headers: {
      Origin: 'http://web.test',
      'Content-Type': 'application/json',
      'X-Forwarded-For': '203.0.113.7',
      Connection: 'keep-alive',
    },
    body: '{"name":"André"}',
  });

describe('the calls with a token in the address', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  /** A real server, because only the real `fetch` refuses some requests. */
  async function startApi(): Promise<Server> {
    const server = createServer((_, response) => response.end());
    await new Promise<void>((resolve) => server.listen(0, resolve));
    vi.stubEnv('API_URL', `http://localhost:${(server.address() as AddressInfo).port}`);
    return server;
  }

  it.each([
    ['a HEAD', 'HEAD', {}],
    ['an Expect header', 'POST', { Expect: '100-continue' }],
    ['an Upgrade header', 'GET', { Upgrade: 'websocket' }],
  ])('TEAM-70 forwards %s, as a rewrite does', async (_, method, headers) => {
    const server = await startApi();
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await proxy(
      new NextRequest(`http://web.test${PATH}`, { method, headers: new Headers(headers) }),
    );
    server.close();

    expect(response.status).toBe(200);
  });

  it('TEAM-70 gives up on an api that takes more than 10 seconds', async () => {
    const server = await startApi();
    // The time is over at once, so the test does not wait for it.
    const limit = vi
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(AbortSignal.abort(new DOMException('', 'TimeoutError')));
    const written = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await proxy(post());
    server.close();

    expect(limit).toHaveBeenCalledWith(10_000);
    expect(response.status).toBe(503);
    expect(written.mock.calls).toEqual([['proxy: the api did not answer (TimeoutError)']]);
  });

  it('TEAM-70 sends them to the api with the body and who sent them', async () => {
    const api = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(null, { status: 204, headers: { 'Set-Cookie': 'session=1; Path=/' } }),
      ),
    );
    vi.stubGlobal('fetch', api);

    const response = await proxy(post());

    const [url, init] = api.mock.calls[0]!;
    expect(String(url)).toBe(`http://localhost:3001${PATH}`);
    expect(init!.method).toBe('POST');
    expect(await new Response(init!.body).text()).toBe('{"name":"André"}');
    const headers = new Headers(init!.headers);
    expect(headers.get('origin')).toBe('http://web.test');
    expect(headers.get('x-forwarded-for')).toBe('203.0.113.7');
    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toBe('session=1; Path=/');
  });

  it('CHEC-28 keeps the token of an order out of the log', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('fetch failed'))),
    );
    const written = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await proxy(
      new NextRequest('http://web.test/api/v1/order-links/SECRET/payment'),
    );

    expect(response.status).toBe(503);
    expect(String(written.mock.calls)).not.toContain('SECRET');
  });

  it('TEAM-70 writes only the name of the error when the api does not answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError(`fetch failed for ${PATH}`))),
    );
    const written = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await proxy(post());

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'SERVICE_UNAVAILABLE' });
    expect(written.mock.calls).toEqual([['proxy: the api did not answer (TypeError)']]);
    expect(String(written.mock.calls)).not.toContain('SECRET');
  });
});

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

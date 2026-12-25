import { setTimeout as sleep } from 'node:timers/promises';
import type { Page } from 'playwright';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import {
  FakeApi,
  OTHER_OWNER,
  OTHER_SESSION_HEADER,
  OWNER,
  SESSION_HEADER,
  SIGNED_IN,
  WITHOUT_STORE,
} from './fake-api';

const DASHBOARD = ['/painel', '/painel/pedidos', '/painel/nao-existe'];

describe('access to the pages', () => {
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

  async function open(path: string, headers: Record<string, string> = {}) {
    const response = await fetch(`${browser.url}${path}`, { headers, redirect: 'manual' });
    return {
      status: response.status,
      location: response.headers.get('Location'),
      html: await response.text(),
    };
  }

  const findTitle = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

  it.each(DASHBOARD)('AUTH-31 leads who has no session to /entrar: %s', async (path) => {
    const answer = await open(path);

    expect(answer).toMatchObject({ status: 307, location: '/entrar' });
    expect(api.requests).toEqual([]);
  });

  it.each(DASHBOARD)('AUTH-31 leads who has an ended session to /entrar: %s', async (path) => {
    api.person = null;

    const answer = await open(path, { Cookie: SESSION_HEADER });

    expect(answer).toMatchObject({ status: 307, location: '/entrar' });
  });

  it('AUTH-33 tells /entrar that the session ended when the person was in the dashboard', async () => {
    const answer = await open('/painel/pedidos', { Referer: `${browser.url}/painel/agenda` });

    expect(answer).toMatchObject({ status: 307, location: '/entrar?sessao=encerrada' });
  });

  it.each(['/entrar', '/', 'not an address'])(
    'AUTH-31 says nothing about a session to who comes from somewhere else: %s',
    async (from) => {
      const referer = from.startsWith('/') ? `${browser.url}${from}` : from;

      expect(await open('/painel/pedidos', { Referer: referer })).toMatchObject({
        location: '/entrar',
      });
    },
  );

  it.each(DASHBOARD)('AUTH-69 leads who has no store to /sem-loja: %s', async (path) => {
    api.person = WITHOUT_STORE;

    expect(await open(path, { Cookie: SESSION_HEADER })).toMatchObject({
      status: 307,
      location: '/sem-loja',
    });
  });

  it('opens the orders of who has a store, with one question to the api', async () => {
    const page = await browser.openPage({ ...SIGNED_IN, path: '/painel/pedidos' });

    expect(await findTitle(page, 'Pedidos').isVisible()).toBe(true);
    expect(api.requests.map(({ route }) => route)).toEqual(['GET /api/v1/me']);
  });

  it('leads from /painel to the orders, and answers 404 to an unknown address', async () => {
    expect(await open('/painel', { Cookie: SESSION_HEADER })).toMatchObject({
      status: 307,
      location: '/painel/pedidos',
    });
    expect((await open('/painel/nao-existe', { Cookie: SESSION_HEADER })).status).toBe(404);
  });

  it('AUTH-34 gives each person only their store, when two ask at the same time', async () => {
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));
    const first = open('/painel/pedidos', { Cookie: SESSION_HEADER });
    await expect.poll(() => api.received('GET /api/v1/me').length).toBe(1);
    const second = open('/painel/pedidos', { Cookie: OTHER_SESSION_HEADER });
    // Time for the second request to get to the api while the first one still waits.
    await sleep(500);
    answer();
    const [own, other] = await Promise.all([first, second]);

    expect(own.html).toContain(OWNER.store?.name);
    expect(own.html).not.toContain(OTHER_OWNER.store?.name);
    expect(other.html).toContain(OTHER_OWNER.store?.name);
    expect(other.html).not.toContain(OWNER.store?.name);
  });

  it('gives the api only the cookie of the session', async () => {
    await open('/painel/pedidos', { Cookie: `theme=dark; ${SESSION_HEADER}; visitor=42` });

    expect(api.received('GET /api/v1/me').map(({ headers }) => headers.cookie)).toEqual([
      SESSION_HEADER,
    ]);
  });

  it.each([
    ['is off', () => (api.isOff = true)],
    [
      'has no database',
      () =>
        api.answer('GET /api/v1/me', {
          status: 503,
          body: { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' },
        }),
    ],
  ])(
    'AUTH-56 shows an error and tries again, without leaving, when the api %s',
    async (_, fail) => {
      fail();

      const page = await browser.openPage({ ...SIGNED_IN, path: '/painel/pedidos' });

      const title = findTitle(page, 'Não foi possível abrir esta página');
      await title.waitFor();
      expect(new URL(page.url()).pathname).toBe('/painel/pedidos');
      expect(await page.locator('body').innerText()).not.toMatch(/unavailable|error|503|api/i);

      api.reset();
      await page.getByRole('button', { name: 'Tentar de novo' }).click();
      await findTitle(page, 'Pedidos').waitFor();
      expect(await title.count()).toBe(0);
    },
  );
});

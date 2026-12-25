import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';

describe('/', () => {
  const api = new FakeApi();
  let browser: TestBrowser;

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  it('AUTH-66 leads to /entrar', async () => {
    const response = await fetch(browser.url, { redirect: 'manual' });

    expect(response.status).toBe(307);
    expect(response.headers.get('Location')).toBe('/entrar');
  });

  it('AUTH-66 AUTH-67 ends in the orders when the person is signed in', async () => {
    const page = await browser.openPage({ ...SIGNED_IN, path: '/' });

    expect(page.url()).toBe(`${browser.url}/painel/pedidos`);
  });
});

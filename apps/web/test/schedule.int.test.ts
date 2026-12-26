import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { SLUG } from './fake-storefront';

const STORE = `/loja/${SLUG}`;
const PATH = `${STORE}/horario`;
const CART_KEY = 'florize:cart:store-casa-jacinta';
const SAVED = JSON.stringify({
  version: 1,
  items: [
    {
      id: 'line-zinias',
      productId: 'zinias',
      name: 'Zínias do campo',
      quantity: 2,
      message: 'Parabéns',
      seenPriceCents: 11900,
    },
  ],
});

describe('the choice of the time, before it exists', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => api.reset());

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(width = 390): Promise<Page> {
    const page = await browser.openPage({
      path: PATH,
      width,
      storageState: {
        cookies: [],
        origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value: SAVED }] }],
      },
    });
    pages.push(page);
    return page;
  }

  const readCart = (page: Page) => page.evaluate((key) => localStorage.getItem(key), CART_KEY);

  it('VITR-93 says that the step is not ready, and keeps the cart', async () => {
    const page = await open();

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe(
      'A escolha de horário ainda não está disponível',
    );
    expect(await page.getByRole('main').innerText()).toContain('Seu carrinho está salvo.');
    await page.getByRole('link', { name: 'Voltar à loja' }).click();

    await page.waitForURL(`${browser.url}${STORE}`);
    expect(await readCart(page)).toBe(SAVED);
  });

  it('VITR-93 fits in 320 px', async () => {
    const page = await open(320);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });

  it('VITR-13 answers 404 for a store that is not published', async () => {
    api.stores.delete(SLUG);

    expect((await fetch(`${browser.url}${PATH}`)).status).toBe(404);
  });
});

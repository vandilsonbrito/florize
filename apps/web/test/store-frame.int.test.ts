import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { TimeChoice } from '../src/lib/time-choice';
import { expectFocusOn } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { SLUG } from './fake-storefront';

const STORE = `/loja/${SLUG}`;
const LOGOS = 'https://logos.test';
const LOGO = `${LOGOS}/casa.svg`;
const CART_KEY = 'florize:cart:store-casa-jacinta';
const CHOICE_KEY = 'florize:time-choice:store-casa-jacinta';

const ROSE = 'rgb(168, 63, 101)';
const LEAF = 'rgb(31, 107, 74)';
const FOCUS = 'rgb(28, 95, 214)';

const CHOICE: TimeChoice = {
  method: 'delivery',
  cep: '80420000',
  feeCents: 1800,
  address: { street: 'Rua Fictícia', neighborhood: 'Batel', city: 'Curitiba', state: 'PR' },
  date: '2027-05-07',
  windowId: 'window-1000',
  startsAt: '10:00',
  endsAt: '12:00',
};
const ITEM = {
  id: 'line-astromelias',
  productId: 'astromelias',
  name: 'Buquê de astromélias',
  quantity: 2,
  message: '',
  seenPriceCents: 15400,
};

/** Each page of the store, with the title that it shows on a phone instead of the menu. */
const PAGES = [
  { path: STORE, title: null, current: 'Início' },
  { path: `${STORE}/produtos/astromelias`, title: 'Arranjo', current: 'Arranjos' },
  { path: `${STORE}/carrinho`, title: 'Carrinho', current: null },
  { path: `${STORE}/horario`, title: 'Entrega e horário', current: 'Horários' },
  { path: `${STORE}/dados`, title: 'Seus dados', current: null },
];
const AFTER = PAGES.slice(1);

const picture = (width: number, height: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#000"/></svg>`;

describe('the frame of the pages of a store', () => {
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

  const store = () => api.stores.get(SLUG)!;

  interface Visit {
    width?: number;
    /** The size of the picture of the logo. */
    size?: [number, number];
  }

  /** Opens a page of the store with a cart and a chosen time, and waits until React answers. */
  async function visit(path: string, { width = 1280, size = [300, 60] }: Visit = {}) {
    const value = JSON.stringify({ version: 1, items: [ITEM] });
    const page = await browser.openPage({
      path: '/healthz',
      width,
      storageState: {
        cookies: [],
        origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value }] }],
      },
    });
    pages.push(page);
    await page.route(`${LOGOS}/**`, (route) =>
      route.fulfill({ contentType: 'image/svg+xml', body: picture(...size) }),
    );
    await page.evaluate(
      ([key, text]) => sessionStorage.setItem(key!, text!),
      [CHOICE_KEY, JSON.stringify(CHOICE)],
    );
    await page.goto(`${browser.url}${path}`);
    await waitForReact(page);
    return page;
  }

  const waitForReact = (page: Page) =>
    page.waitForFunction(() => {
      const link = document.querySelector('header a');
      return !!link && Object.keys(link).some((key) => key.startsWith('__reactProps'));
    });

  const findHeader = (page: Page) => page.getByRole('banner');
  const findMenu = (page: Page) => findHeader(page).getByRole('navigation');
  const findCartLink = (page: Page) =>
    findHeader(page).getByRole('link', { name: /^Abrir o carrinho/ });
  const findBrand = (page: Page) =>
    findHeader(page).getByRole('link', { name: store().name, exact: true });
  const findLogo = (page: Page) => findHeader(page).getByRole('img', { name: store().name });
  const styleOf = (page: Page, selector: string, property: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);
  const overflow = (page: Page) =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

  describe('the logo or the name', () => {
    it.each(PAGES)(
      'MARC-29 MARC-32 shows the logo, which leads to the store: $path',
      async (to) => {
        store().logoUrl = LOGO;

        for (const width of [390, 1280]) {
          const page = await visit(to.path, { width });
          await findLogo(page).waitFor();

          expect(await findLogo(page).getAttribute('src')).toBe(LOGO);
          expect(await findBrand(page).getAttribute('href')).toBe(STORE);
          expect(await findHeader(page).getByText(store().name).count()).toBe(0);
        }
      },
    );

    it.each(PAGES)('MARC-30 MARC-35 shows the name without a logo: $path', async (to) => {
      const page = await visit(to.path);

      expect(await findBrand(page).innerText()).toBe('Casa Jacinta');
      expect(await findHeader(page).getByRole('img').count()).toBe(0);
      expect(await page.getByRole('img', { name: /Florize/ }).count()).toBe(0);
    });

    it('MARC-31 shows the name when the logo does not load', async () => {
      store().logoUrl = LOGO;
      const page = await browser.openPage({ path: STORE, block: `${LOGOS}/**` });
      pages.push(page);

      await findHeader(page).getByText('Casa Jacinta').waitFor();

      expect(await findHeader(page).getByRole('img').count()).toBe(0);
    });

    it('MARC-31 shows the name when the logo fails before React listens', async () => {
      store().logoUrl = LOGO;
      let release = () => {};
      const scripts = new Promise<void>((resolve) => (release = resolve));
      const page = await browser.openPage({
        path: STORE,
        block: `${LOGOS}/**`,
        scriptsAfter: scripts,
      });
      pages.push(page);
      await page.waitForFunction(
        () => document.querySelector<HTMLImageElement>('header img')?.complete,
      );
      release();

      await findHeader(page).getByText('Casa Jacinta').waitFor();

      expect(await findHeader(page).getByRole('img').count()).toBe(0);
    });

    it.each([
      [2000, 100, 390],
      [100, 2000, 390],
      [2000, 100, 1280],
      [100, 2000, 1280],
      [300, 60, 320],
    ])('MARC-76 keeps a logo of %i × %i whole (%i px)', async (width, height, screen) => {
      store().logoUrl = LOGO;

      const page = await visit(`${STORE}/carrinho`, { width: screen, size: [width, height] });
      await findLogo(page).waitFor();
      const box = (await findLogo(page).boundingBox())!;

      expect(box.height).toBeLessThanOrEqual(48);
      expect(box.width).toBeLessThanOrEqual(240);
      expect(box.width / box.height / (width / height)).toBeCloseTo(1, 1);
      expect(await overflow(page)).toBe(0);
    });

    it.each([320, 390, 900, 1280])(
      'MARC-75 writes a name of 80 letters without covering anything (%i px)',
      async (width) => {
        store().name = 'Floricultura'.padEnd(80, 'a');

        for (const { path } of PAGES) {
          const page = await visit(path, { width });
          const name = (await findBrand(page).boundingBox())!;
          const others = await findHeader(page)
            .locator('a:visible, span:visible')
            .filter({ hasNotText: store().name })
            .evaluateAll((nodes) =>
              nodes.map((node) => node.getBoundingClientRect().toJSON() as DOMRect),
            );

          expect(await overflow(page)).toBe(0);
          for (const other of others) {
            const apart =
              other.right <= name.x + 1 ||
              other.left >= name.x + name.width - 1 ||
              other.bottom <= name.y + 1 ||
              other.top >= name.y + name.height - 1;
            expect(apart, `${path} ${width}`).toBe(true);
          }
        }
      },
    );
  });

  describe('the menu and the way back', () => {
    it.each(AFTER)('MARC-50 shows the menu and the cart on a wide window: $path', async (to) => {
      for (const width of [900, 1280]) {
        const page = await visit(to.path, { width });

        expect(await findMenu(page).getByRole('link').allInnerTexts()).toEqual([
          'Início',
          'Arranjos',
          'Horários',
          'Contato',
        ]);
        expect(await findCartLink(page).isVisible()).toBe(true);
        expect(await findHeader(page).getByText(to.title!, { exact: true }).isVisible()).toBe(
          false,
        );
        expect(await findMenu(page).locator('[aria-current]').allInnerTexts()).toEqual(
          to.current ? [to.current] : [],
        );
      }
    });

    it.each(AFTER)('shows the way back and the name of the page on a phone: $path', async (to) => {
      for (const width of [390, 899]) {
        const page = await visit(to.path, { width });

        expect(await findMenu(page).isVisible()).toBe(false);
        expect(await findCartLink(page).isVisible()).toBe(false);
        expect(await findHeader(page).getByText(to.title!, { exact: true }).isVisible()).toBe(true);
        expect(
          await findHeader(page)
            .getByRole('link', { name: /^Voltar/ })
            .isVisible(),
        ).toBe(true);
      }
    });

    it.each(AFTER)('MARC-51 takes "Arranjos" to the list of the store: $path', async (to) => {
      const page = await visit(to.path);

      await findMenu(page).getByRole('link', { name: 'Arranjos' }).click();

      await page.waitForURL(`${browser.url}${STORE}#arranjos`);
      await page.waitForFunction(
        () => Math.abs(document.getElementById('arranjos')!.getBoundingClientRect().top) < 2,
      );
    });

    it('MARC-51 takes "Início" to the store', async () => {
      const page = await visit(`${STORE}/carrinho`);

      await findMenu(page).getByRole('link', { name: 'Início' }).click();

      await page.waitForURL(`${browser.url}${STORE}`);
    });

    it('MARC-60 moves the focus through the header and then the content', async () => {
      const page = await visit(`${STORE}/carrinho`, { width: 390 });

      for (const target of [
        findHeader(page).getByRole('link', { name: 'Voltar' }),
        findBrand(page),
      ]) {
        await page.keyboard.press('Tab');
        await expectFocusOn(page, target);
      }
      await page.keyboard.press('Tab');

      expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true);
    });
  });

  describe('the colour', () => {
    it.each([
      ['rose', ROSE],
      ['leaf', LEAF],
    ])('MARC-33 paints buttons, links and marks with %s', async (brandColor, colour) => {
      store().brandColor = brandColor;

      const page = await visit(STORE);

      const button = page.getByRole('link', { name: 'Comprar flores' });
      expect(await button.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(colour);
      const talk = page.getByRole('link', { name: 'Falar com a loja' });
      expect(await talk.evaluate((node) => getComputedStyle(node).color)).toBe(colour);
      expect(await styleOf(page, 'header nav a[aria-current]', 'border-bottom-color')).toBe(colour);
      const count = findHeader(page).getByText('2', { exact: true });
      expect(await count.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(colour);
    });

    it.each(PAGES)('MARC-33 takes the light backgrounds from the colour: $path', async (to) => {
      const read = async (brandColor: string) => {
        store().brandColor = brandColor;
        const page = await visit(to.path);
        await page.locator('main').first().waitFor();
        return page.evaluate(() =>
          [...document.querySelectorAll('[data-brand] *')]
            .map((node) => getComputedStyle(node).backgroundColor)
            .join(),
        );
      };

      const rose = await read('rose');
      const leaf = await read('leaf');

      // Nothing of the pink of Florize is left on a page of another colour.
      for (const pink of ['181, 72, 111', '249, 233, 238', '251, 242, 245', '168, 63, 101']) {
        expect(leaf).not.toContain(pink);
      }
      expect(rose).not.toContain('181, 72, 111');
    });

    it('MARC-33 keeps the colour when the arrangements do not load', async () => {
      store().brandColor = 'leaf';
      api.answer(`GET /api/v1/stores/${SLUG}/products?page=1&pageSize=24`, { status: 500 });
      const page = await browser.openPage({ path: STORE });
      pages.push(page);

      const retry = page.getByRole('button', { name: 'Tentar de novo' });
      await retry.waitFor();

      expect(await retry.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(LEAF);
    });

    it('MARC-34 keeps the outline of the focus in every store', async () => {
      store().brandColor = 'leaf';
      const page = await visit(STORE);

      await page.keyboard.press('Tab');

      expect(await styleOf(page, ':focus', 'outline-color')).toBe(FOCUS);
    });
  });

  describe('the footer', () => {
    it.each([STORE, `${STORE}/produtos/astromelias`])(
      'MARC-36 names the store: %s',
      async (path) => {
        const page = await visit(path);

        expect(await page.getByRole('contentinfo').innerText()).toMatch(
          /^Casa Jacinta\s+Falar com a loja\s+Feito com Florize$/,
        );
      },
    );

    it.each([STORE, `${STORE}/produtos/astromelias`])(
      'MARC-36 ends a wide footer with the credit, and underlines no link: %s',
      async (path) => {
        const page = await visit(path);
        const footer = page.getByRole('contentinfo');

        const credit = (await footer.getByText('Feito com Florize').boundingBox())!;
        const talk = footer.getByRole('link', { name: 'Falar com a loja' });

        expect(credit.x + credit.width).toBe(1200);
        expect(await talk.evaluate((node) => getComputedStyle(node).textDecorationLine)).toBe(
          'none',
        );
      },
    );

    it.each([STORE, `${STORE}/produtos/astromelias`])(
      'MARC-37 shows the address only with the pickup on: %s',
      async (path) => {
        const address = 'Rua das Camélias, 210';
        const without = await visit(path);
        expect(await without.getByRole('contentinfo').getByText(address).count()).toBe(0);

        store().pickupAddress = address;
        const page = await visit(path);

        expect(await page.getByRole('contentinfo').getByText(address).isVisible()).toBe(true);
      },
    );
  });

  it.each(PAGES)('MARC-39 shows no brand of a store that is not published: $path', async (to) => {
    Object.assign(store(), { logoUrl: LOGO, brandColor: 'leaf' });
    const published = await (await fetch(`${browser.url}${STORE}`)).text();
    expect(published).toContain('data-brand="leaf"');
    api.stores.delete(SLUG);

    const response = await fetch(`${browser.url}${to.path}`);
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(html).not.toContain('data-brand="leaf"');
    expect(html).not.toContain(LOGO);
    expect(html).not.toContain('Casa Jacinta');
  });
});

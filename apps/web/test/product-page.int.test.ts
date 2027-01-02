import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, tabTo } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { product, PHOTO_URL } from './fake-products';
import { SLUG } from './fake-storefront';

const STORE = `/loja/${SLUG}`;
const PATH = `${STORE}/produtos/astromelias`;
const TOUCH = { width: 390, hasTouch: true, isMobile: true };

interface Point {
  x: number;
  y: number;
}

describe('the page of an arrangement', () => {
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

  async function open(options: PageOptions = {}): Promise<Page> {
    const page = await browser.openPage({ path: PATH, ...options });
    pages.push(page);
    // Before React answers, the photos do not count their position.
    await page.waitForFunction(() => {
      const main = document.querySelector('main a');
      return !main || Object.keys(main).some((key) => key.startsWith('__reactProps'));
    });
    return page;
  }

  const sell = (...changes: Parameters<typeof product>) =>
    (api.stores.get(SLUG)!.products = [product(...changes)]);
  const request = (path: string) => fetch(`${browser.url}${path}`);
  const findMain = (page: Page) => page.getByRole('main');
  const findTitle = (page: Page) => page.getByRole('heading', { level: 1 });
  const findPhotos = (page: Page) => page.getByRole('region', { name: /^Fotos de/ });
  const findNext = (page: Page) => page.getByRole('button', { name: 'Próxima foto' });
  const findPrevious = (page: Page) => page.getByRole('button', { name: 'Foto anterior' });
  const waitForPosition = (page: Page, position: string) =>
    findMain(page).getByText(position).waitFor();
  const scrollWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

  it('VITR-19 shows the photos, the name, the price and the description', async () => {
    sell('astromelias', 'Buquê de astromélias', { description: 'Flores do dia.\nCom eucalipto.' });

    const page = await open();

    expect(await findTitle(page).innerText()).toBe('Buquê de astromélias');
    expect(await findMain(page).innerText()).toContain('R$\u00a0189,00');
    expect(await findMain(page).getByText('Flores do dia.').innerText()).toBe(
      'Flores do dia.\nCom eucalipto.',
    );
    expect(await findMain(page).locator('img').count()).toBe(1);
    expect(await page.title()).toBe('Buquê de astromélias');
  });

  it('VITR-19 leaves no space for a description that there is not', async () => {
    const page = await open();

    expect(await findMain(page).locator('p').count()).toBe(1);
  });

  it('VITR-20 counts the photo that a finger brought', async () => {
    const page = await open(TOUCH);
    await waitForPosition(page, '1 de 3');
    const { x, y, width } = (await findPhotos(page).boundingBox())!;
    const session = await page.context().newCDPSession(page);
    // Not `synthesizeScrollGesture`, which moves nothing in Linux.
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: Point[]) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints });

    await touch('touchStart', { x: x + width - 60, y: y + 200 });
    for (let moved = 20; moved <= 260; moved += 20) {
      await touch('touchMove', { x: x + width - 60 - moved, y: y + 200 });
    }
    await touch('touchEnd');

    await waitForPosition(page, '2 de 3');
    // A finger slides the photos: the arrows are for who has a mouse.
    expect(await findNext(page).isVisible()).toBe(false);
  });

  it('VITR-20 counts the photo that came before the JavaScript', async () => {
    let release = () => {};
    const scriptsAfter = new Promise<void>((resolve) => (release = resolve));
    const page = await browser.openPage({ ...TOUCH, path: PATH, scriptsAfter });
    pages.push(page);
    await findPhotos(page).evaluate((strip) =>
      strip.scrollTo({ left: strip.clientWidth, behavior: 'instant' }),
    );

    release();

    await waitForPosition(page, '2 de 3');
  });

  it('VITR-20 changes the photo with the arrows of the keyboard', async () => {
    const page = await open();

    await tabTo(page, findPhotos(page));
    await page.keyboard.press('ArrowRight');
    await waitForPosition(page, '2 de 3');
    await page.keyboard.press('ArrowRight');
    await waitForPosition(page, '3 de 3');
    await page.keyboard.press('ArrowLeft');

    await waitForPosition(page, '2 de 3');
    await expectFocusOn(page, findPhotos(page));
  });

  it('VITR-20 changes the photo with the two arrows over it, for a mouse', async () => {
    const page = await open();
    expect(await findPrevious(page).getAttribute('aria-disabled')).toBe('true');

    await findNext(page).click();
    await waitForPosition(page, '2 de 3');
    await findNext(page).click();
    await waitForPosition(page, '3 de 3');
    expect(await findNext(page).getAttribute('aria-disabled')).toBe('true');
    await findPrevious(page).click();

    await waitForPosition(page, '2 de 3');
  });

  it('VITR-20 has no counter and no arrows with one photo only', async () => {
    sell('astromelias', 'Buquê de astromélias');

    const page = await open();

    // Not any "1 de 1": the counter of the card also reads "200 de 200".
    expect(
      await findMain(page)
        .getByText(/Foto \d+ de/)
        .count(),
    ).toBe(0);
    expect(await page.getByRole('button', { name: /foto/i }).count()).toBe(0);
  });

  it('VITR-21 goes back to the page of the store', async () => {
    const page = await open();

    await page.getByRole('link', { name: 'Voltar para a loja' }).click();

    await page.waitForURL(`${browser.url}${STORE}`);
  });

  it.each([
    ['VITR-16 an arrangement that is off', `${STORE}/produtos/lilas`],
    ['VITR-16 an arrangement that does not exist', `${STORE}/produtos/nada`],
    ['VITR-16 an address that is not of an arrangement', `${STORE}/produtos/a%20b`],
    ['VITR-15 an arrangement of another store', `${STORE}/produtos/girassois`],
  ])('%s answers 404 and shows the way to the others', async (_case, path) => {
    api.stores.set('outra', {
      ...api.stores.get(SLUG)!,
      id: 'outra',
      products: [product('girassois', 'Girassóis')],
    });

    expect((await request(path)).status).toBe(404);
    const page = await open({ path });

    expect(await findTitle(page).innerText()).toBe('Arranjo não encontrado');
    expect(await findMain(page).innerText()).not.toContain('Girassóis');
    const way = page.getByRole('link', { name: 'Ver os arranjos da loja' });
    expect(await way.getAttribute('href')).toBe(`${STORE}#arranjos`);
  });

  it('VITR-13 answers 404 for an arrangement of a store that is not published', async () => {
    api.stores.delete(SLUG);

    expect((await request(PATH)).status).toBe(404);
    const page = await open();

    expect(await findTitle(page).innerText()).toBe('Página não encontrada');
  });

  it('VITR-47 VITR-48 shows a long name and markup as text, without widening the page', async () => {
    const name = `<b>Arranjo</b>${'muitocomprido'.repeat(5)}`;
    sell('astromelias', name, { description: `<img src=x onerror="window.ran=1">${name}` });

    const page = await open({ width: 320 });

    expect(await findTitle(page).innerText()).toBe(name);
    expect(await findMain(page).innerText()).toContain('<img src=x onerror="window.ran=1">');
    expect(await page.evaluate(() => 'ran' in window)).toBe(false);
    expect(await scrollWidth(page)).toBe(320);
  });

  it('VITR-49 shows the name where a photo did not load', async () => {
    sell('astromelias', 'Buquê de astromélias', {
      photos: [
        { id: 'ok', url: PHOTO_URL },
        { id: 'broken', url: `${api.url}/nada.jpg` },
      ],
    });

    const page = await open({ width: 390 });
    await findNext(page).click();

    const missing = page.locator('[data-photo-missing]');
    await missing.waitFor();
    expect(await missing.innerText()).toBe('Buquê de astromélias');
    expect((await missing.boundingBox())!.width).toBe(390);
  });

  const findAdd = (page: Page) => page.getByRole('button', { name: /^Adicionar ao carrinho/ });
  const boxesOf = async (page: Page) => ({
    back: await page.getByRole('link', { name: 'Voltar para a loja' }).boundingBox(),
    photos: (await findPhotos(page).boundingBox())!,
    title: (await findTitle(page).boundingBox())!,
    add: (await findAdd(page).boundingBox())!,
  });

  it.each([900, 1280, 1920])(
    'MARC-48 MARC-40 puts the photo beside the rest on a window of %i px',
    async (width) => {
      const page = await open({ width });

      const { back, photos, title, add } = await boxesOf(page);

      expect(title.x).toBeGreaterThan(photos.x + photos.width);
      expect(add.x).toBe(title.x);
      expect(title.y).toBeLessThan(photos.y + photos.height);
      expect(photos.width).toBeCloseTo(photos.height, 0);
      expect(back!.y + back!.height).toBeLessThanOrEqual(photos.y);
      expect(back!.x).toBe(photos.x);
      expect(await scrollWidth(page)).toBe(width);
    },
  );

  it('MARC-40 takes the widths of the design on a window of 1280 px', async () => {
    const page = await open({ width: 1280 });

    const { photos, title, add } = await boxesOf(page);

    expect([photos.x, Math.round(photos.width)]).toEqual([80, 553]);
    expect([Math.round(title.x), Math.round(add.width)]).toEqual([697, 503]);
  });

  it.each([320, 390, 899])(
    'MARC-49 MARC-41 puts the rest after the photo on a window of %i px',
    async (width) => {
      const page = await open({ width });

      const { photos, title, add } = await boxesOf(page);

      expect(title.y).toBeGreaterThanOrEqual(photos.y + photos.height);
      expect(add.y).toBeGreaterThan(title.y);
      expect(photos.width / photos.height).toBeCloseTo(4 / 5, 2);
      expect(photos.width).toBe(Math.min(width, 560));
      expect(await scrollWidth(page)).toBe(width);
    },
  );

  it('MARC-60 moves the focus through the photos and then the options', async () => {
    const page = await open({ width: 1280 });
    const targets = [findNext(page), page.getByRole('button', { name: /^Aumentar/ })];

    await tabTo(page, targets[0]!);
    await tabTo(page, targets[1]!);

    expect(
      await findTitle(page).evaluate(
        (title) => !!(document.activeElement!.compareDocumentPosition(title) & 2),
      ),
    ).toBe(true);
  });
});

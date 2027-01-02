import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { expectFocusOn } from './accessibility';
import { product } from './fake-products';
import { fakeWindow, answerAvailability } from './fake-availability';
import { SLUG } from './fake-storefront';

const PATH = `/loja/${SLUG}`;
const GET_STORE = `GET /api/v1/stores/${SLUG}`;
const GET_PRODUCTS = `GET /api/v1/stores/${SLUG}/products?page=1&pageSize=24`;
const GET_NEXT_TIME = `GET /api/v1/stores/${SLUG}/availability?quantity=1`;
const CART_KEY = 'florize:cart:store-casa-jacinta';

/** A promise that the test settles when it wants. */
function gate() {
  let release = () => {};
  const closed = new Promise<void>((resolve) => (release = resolve));
  return { closed, release };
}

const savedCart = (...quantities: number[]) =>
  JSON.stringify({
    version: 1,
    items: quantities.map((quantity, index) => ({
      id: `line-${index}`,
      productId: 'tulipas',
      name: 'Tulipas',
      quantity,
      message: `Cartão ${index}`,
      seenPriceCents: 15900,
    })),
  });

describe('the page of a store', () => {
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

  async function open(options: PageOptions & { cart?: string } = {}): Promise<Page> {
    const { cart, ...rest } = options;
    const storageState = cart
      ? {
          cookies: [],
          origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value: cart }] }],
        }
      : undefined;
    const page = await browser.openPage({ path: PATH, storageState, ...rest });
    pages.push(page);
    await waitForReact(page);
    // The header comes before the list: the blocks arrive with it, and leave when the list does.
    await page.getByText('Carregando os arranjos').waitFor({ state: 'detached' });
    return page;
  }

  /** Waits until React answers to the header, where the page has one. Before that there is no cart. */
  const waitForReact = (page: Page) =>
    page.waitForFunction(() => {
      const link = document.querySelector('header a');
      return !link || Object.keys(link).some((key) => key.startsWith('__reactProps'));
    });

  const request = (path: string) => fetch(`${browser.url}${path}`, { redirect: 'manual' });
  const findSection = (page: Page) => page.getByRole('region', { name: 'Nossos arranjos' });
  const findCards = (page: Page) => findSection(page).getByRole('listitem');
  const readCards = async (page: Page) =>
    Promise.all(
      (await findCards(page).all()).map(async (card) =>
        (await card.innerText()).replace(/\s+/g, ' ').trim(),
      ),
    );
  const findHeader = (page: Page) => page.getByRole('banner');
  const findCartLink = (page: Page) =>
    findHeader(page).getByRole('link', { name: /^Abrir o carrinho/ });
  const findTitle = (page: Page) => page.getByRole('heading', { level: 1 });
  const readMain = async (path: string) => {
    const page = await open({ path });
    return page.locator('main').innerText();
  };

  describe('what is not public', () => {
    it('VITR-13 answers 404 for a store that is not published', async () => {
      api.stores.delete(SLUG);

      const response = await request(PATH);

      expect(response.status).toBe(404);
      expect(await response.text()).not.toContain('Casa Jacinta');
    });

    it('VITR-14 shows the page of any address that does not exist', async () => {
      api.stores.delete(SLUG);

      expect((await request('/loja/nao-existe')).status).toBe(404);
      expect((await request('/loja/Com%20Espaco')).status).toBe(404);
      const anyAddress = await readMain('/nada-aqui');
      expect(anyAddress).toContain('Página não encontrada');
      expect(await readMain(PATH)).toBe(anyAddress);
      expect(await readMain('/loja/nao-existe')).toBe(anyAddress);
    });

    it('VITR-70 answers 404 at the old address of a store, without citing the new one', async () => {
      api.stores.set('casa-nova', api.stores.get(SLUG)!);
      api.stores.delete(SLUG);

      const response = await request(PATH);

      expect(response.status).toBe(404);
      expect(response.headers.get('location')).toBeNull();
      expect(await response.text()).not.toContain('casa-nova');
    });

    it('VITR-17 asks only for the store of the address', async () => {
      const page = await open({ path: `${PATH}?tenantId=outra&slug=outra` });
      // The last thing that the page asks.
      await page.getByText('Próxima vaga').waitFor();

      expect([...new Set(api.requests.map((item) => item.route))]).toEqual([
        GET_STORE,
        GET_PRODUCTS,
        GET_NEXT_TIME,
      ]);
    });

    it('VITR-50 answers 404 on the next page and keeps the cart', async () => {
      const page = await open({ cart: savedCart(2) });
      api.stores.delete(SLUG);

      const response = await page.reload();

      expect(response!.status()).toBe(404);
      expect(await findTitle(page).innerText()).toBe('Página não encontrada');
      expect(await page.evaluate((key) => localStorage.getItem(key), CART_KEY)).toBe(savedCart(2));
    });
  });

  describe('the arrangements', () => {
    it('VITR-03 lists them under "Nossos arranjos", from the newest to the oldest', async () => {
      const page = await open();

      const names = await findCards(page).locator('strong').allInnerTexts();

      expect(names.map((name) => name.trim())).toEqual([
        'Buquê de astromélias',
        'Zínias do campo',
        'Cravos rosa',
        'Tulipas',
        'Lavandas no vaso',
        'Anêmonas',
      ]);
    });

    it('VITR-04 shows the main photo, the name and the price of each one', async () => {
      const page = await open();
      const first = findCards(page).first();

      expect((await readCards(page))[0]).toBe('Buquê de astromélias R$ 189,00');
      expect(await first.locator('img').getAttribute('src')).toBe(
        api.stores.get(SLUG)!.products[0]!.photos[0]!.url,
      );
    });

    it('VITR-05 leaves out what is not on sale', async () => {
      const page = await open();

      expect(await findSection(page).innerText()).not.toContain('Astromélias lilás');
    });

    it.each([
      ['the photo', 'img'],
      ['the name', 'strong'],
      ['the price', 'text=R$'],
    ])('VITR-06 opens the arrangement from any part of its card: %s', async (_part, selector) => {
      const page = await open();

      await findCards(page).first().locator(selector).click();

      await page.waitForURL(`${browser.url}${PATH}/produtos/astromelias`);
    });

    it('VITR-11 says that there is nothing on sale', async () => {
      api.stores.get(SLUG)!.products = [];

      const page = await open();

      expect(await findSection(page).innerText()).toContain('Ainda não há arranjos à venda.');
      expect(await findCards(page).count()).toBe(0);
    });

    /** The page while the arrangements are held back by the api. */
    async function openLoading(options: PageOptions = {}) {
      const answer = gate();
      api.answer(GET_PRODUCTS, {
        status: 200,
        body: { items: [], page: 1, pageSize: 24, totalItems: 0 },
        after: answer.closed,
      });
      const page = await browser.openPage({ path: PATH, stillArriving: true, ...options });
      pages.push(page);
      const status = page.getByRole('status').filter({ hasText: 'Carregando os arranjos' });
      await status.waitFor({ state: 'attached' });
      return { page, status, release: answer.release };
    }

    it('VITR-10 VITR-56 shows the top of the page at once, and blocks in place of the list', async () => {
      const { page, status, release } = await openLoading();

      await page.getByRole('link', { name: 'Comprar flores' }).waitFor();
      await page.getByRole('heading', { level: 1 }).waitFor();
      await page.getByRole('heading', { level: 2, name: 'Nossos arranjos' }).waitFor();
      expect(await status.count()).toBe(1);
      release();

      await page.getByText('Ainda não há arranjos à venda.').waitFor();
      expect(await status.count()).toBe(0);
    });

    it('VITR-55 keeps the focus where the person put it when the list arrives', async () => {
      const { page, release } = await openLoading();
      const buy = page.getByRole('link', { name: 'Comprar flores' });

      await buy.focus();
      release();
      await page.getByText('Ainda não há arranjos à venda.').waitFor();

      expect(await buy.evaluate((link) => link === document.activeElement)).toBe(true);
    });

    it('VITR-53 does not move the blocks for who asks for less movement', async () => {
      const answer = gate();
      api.answer(GET_PRODUCTS, { status: 500, after: answer.closed });
      const page = await browser.openPage({
        path: PATH,
        reducedMotion: 'reduce',
        stillArriving: true,
      });
      pages.push(page);
      await page.getByText('Carregando os arranjos').waitFor({ state: 'attached' });

      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      answer.release();
    });

    it('VITR-12 says that they did not load, and loads them when asked again', async () => {
      api.answer(GET_PRODUCTS, { status: 500 });
      const page = await open();

      expect(await findTitle(page).innerText()).toBe('Não foi possível carregar os arranjos');
      expect(await page.locator('main').innerText()).toContain('Seu carrinho está salvo.');
      api.followContractOn(GET_PRODUCTS);
      await page.getByRole('button', { name: 'Tentar de novo' }).click();

      await findCards(page).first().waitFor();
    });

    it.each([320, 1280])(
      'VITR-47 shows a long name whole, without covering the price (%i px)',
      async (width) => {
        const name = `Arranjo${'muitocomprido'.repeat(5)} de flores do campo`;
        api.stores.get(SLUG)!.products = [product('longo', name)];

        const page = await open({ width });

        const card = findCards(page).first();
        const nameBox = (await card.locator('strong').boundingBox())!;
        const priceBox = (await card.getByText('R$').boundingBox())!;
        const covers =
          nameBox.x < priceBox.x + priceBox.width &&
          priceBox.x < nameBox.x + nameBox.width &&
          nameBox.y < priceBox.y + priceBox.height &&
          priceBox.y < nameBox.y + nameBox.height;
        expect(covers).toBe(false);
        expect(await card.locator('strong').innerText()).toContain(name);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      },
    );

    it('VITR-48 shows markup in a name as text', async () => {
      const name = '<img src=x onerror="window.ran=1">';
      api.stores.get(SLUG)!.name = name;
      api.stores.get(SLUG)!.products = [product('marcado', name)];

      const page = await open();

      expect((await readCards(page))[0]).toContain(name);
      expect(await page.getByRole('contentinfo').innerText()).toContain(name);
      expect(await page.evaluate(() => 'ran' in window)).toBe(false);
    });

    const breakPhoto = () => {
      api.stores.get(SLUG)!.products = [
        product('sem-foto', 'Tulipas', { photos: [{ id: 'p', url: `${api.url}/nada.jpg` }] }),
      ];
    };

    it('VITR-49 shows the name where the photo did not load', async () => {
      breakPhoto();

      const page = await open();

      const card = findCards(page).first();
      await card.locator('img').waitFor({ state: 'detached' });
      expect((await card.innerText()).split('Tulipas')).toHaveLength(3);
      expect((await card.locator('[data-photo-missing]').boundingBox())!.height).toBeGreaterThan(
        100,
      );
      expect(await card.getByRole('link').getAttribute('href')).toBe(`${PATH}/produtos/sem-foto`);
    });

    it('VITR-49 shows the name of a photo that failed before React started', async () => {
      breakPhoto();
      const scripts = gate();
      const page = await browser.openPage({ path: PATH, scriptsAfter: scripts.closed });
      pages.push(page);
      // The failure happens with no one listening.
      await page.waitForFunction(() =>
        [...document.querySelectorAll('li img')].some((img) => (img as HTMLImageElement).complete),
      );

      scripts.release();

      await page.locator('[data-photo-missing]').waitFor();
    });
  });

  describe('when the store does not load', () => {
    const fails = () => api.answer(GET_STORE, { status: 500 });
    const failures = [
      ['the api answers 500', fails, () => api.followContractOn(GET_STORE)],
      ['the connection is refused', () => api.refuse(), () => api.accept()],
    ] as const;
    const addresses = [PATH, `${PATH}/produtos/astromelias`, `${PATH}/carrinho`];

    // For a test that stops before bringing the api back.
    afterEach(() => api.accept());

    describe.each(failures)('%s', (_failure, breakApi, mendApi) => {
      it.each(addresses)(
        'VITR-12 says that the cart is safe, and tries again at %s',
        async (path) => {
          await breakApi();
          const page = await open({ path });

          expect(await findTitle(page).innerText()).toBe('Não foi possível carregar a loja');
          expect(await page.locator('main').innerText()).toContain('Seu carrinho está salvo.');
          await mendApi();
          await page.getByRole('button', { name: 'Tentar de novo' }).click();

          await page
            .getByRole('heading', {
              level: 1,
              name: /Escolha o arranjo|Buquê de astromélias|carrinho/,
            })
            .waitFor();
        },
      );
    });
  });

  describe('the title of the tab', () => {
    const readTitle = async (path: string) => {
      const page = await open({ path });
      await page.getByRole('heading', { level: 1 }).waitFor();
      await page.waitForLoadState('networkidle');
      return page.title();
    };

    it.each([PATH, `${PATH}/carrinho`])(
      'VITR-55 names the tab when the store does not load, at %s',
      async (path) => {
        api.answer(GET_STORE, { status: 500 });

        expect(await readTitle(path)).toBe('Não foi possível carregar a loja');
      },
    );

    it.each([PATH, `${PATH}/carrinho`, `${PATH}/horario`])(
      'VITR-55 names the tab of a store that is not published, at %s',
      async (path) => {
        api.stores.delete(SLUG);

        expect(await readTitle(path)).toBe('Página não encontrada');
      },
    );

    it('VITR-55 names the tab of an address that does not exist', async () => {
      expect(await readTitle('/nada')).toBe('Página não encontrada');
    });
  });

  describe('more arrangements', () => {
    const GET_SECOND = `GET /api/v1/stores/${SLUG}/products?page=2&pageSize=24`;
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) => product(`p${index + 1}`, `Arranjo ${index + 1}`));
    const sell = (count: number) => (api.stores.get(SLUG)!.products = many(count));
    const findMore = (page: Page) =>
      findSection(page).getByRole('button', { name: 'Ver mais arranjos' });
    const readNames = async (page: Page) =>
      (await findCards(page).locator('strong').allInnerTexts()).map((name) => name.trim());
    const namesUpTo = (count: number) => many(count).map((item) => item.name);
    const waitForCards = (page: Page, count: number) =>
      findCards(page)
        .nth(count - 1)
        .waitFor();

    it('VITR-59 has no button when the 24 are all of them', async () => {
      sell(24);

      const page = await open();

      expect(await findCards(page).count()).toBe(24);
      expect(await findMore(page).count()).toBe(0);
    });

    it('VITR-57 shows the 24 newest and the button when there are more', async () => {
      sell(25);

      const page = await open();

      expect(await readNames(page)).toEqual(namesUpTo(24));
      expect(await findMore(page).isVisible()).toBe(true);
    });

    it('VITR-58 adds up to 24 below, until there are no more', async () => {
      sell(50);
      const page = await open();

      await findMore(page).click();
      await waitForCards(page, 48);
      expect(await readNames(page)).toEqual(namesUpTo(48));
      await findMore(page).click();
      await waitForCards(page, 50);

      expect(await readNames(page)).toEqual(namesUpTo(50));
      await findMore(page).waitFor({ state: 'detached' });
    });

    it('VITR-58 does not repeat one that a new arrangement pushed down', async () => {
      sell(30);
      const page = await open();
      api.stores.get(SLUG)!.products.unshift(product('novo', 'Recém-chegado'));

      await findMore(page).click();
      await waitForCards(page, 30);

      expect(await readNames(page)).toEqual(namesUpTo(30));
    });

    it('VITR-58 takes the focus to the first new arrangement', async () => {
      sell(30);
      const page = await open();

      await findMore(page).focus();
      await page.keyboard.press('Enter');
      await waitForCards(page, 30);

      await expectFocusOn(page, findCards(page).nth(24).getByRole('link'));
    });

    it('VITR-58 keeps the focus on the list when nothing new came', async () => {
      sell(25);
      const page = await open();
      api.stores.get(SLUG)!.products.pop();

      await findMore(page).focus();
      await page.keyboard.press('Enter');
      // Not by its name, which is another one while it loads.
      await findSection(page).getByRole('button').waitFor({ state: 'detached' });

      await expectFocusOn(page, findCards(page).nth(23).getByRole('link'));
    });

    it.each([
      ['the api fails', { status: 500 }],
      ['the connection drops', { status: 200, drop: true }],
    ])('VITR-60 keeps what is shown and tries again when %s', async (_case, failure) => {
      sell(30);
      const page = await open();
      api.answer(GET_SECOND, failure);

      await findMore(page).click();
      await findSection(page).getByRole('alert').waitFor();

      expect(await findSection(page).getByRole('alert').innerText()).toBe(
        'Não foi possível carregar mais arranjos',
      );
      expect(await readNames(page)).toEqual(namesUpTo(24));
      api.followContractOn(GET_SECOND);
      await findMore(page).click();
      await waitForCards(page, 30);
      expect(await findSection(page).getByRole('alert').count()).toBe(0);
    });
  });

  describe('the photos of the list', () => {
    const PHOTOS = 'http://photos.test';
    const PIXEL = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="5"/>';

    /** A phone on a store with 24 arrangements, and which of their photos it asked for. */
    async function openWithPhotos() {
      api.stores.get(SLUG)!.products = Array.from({ length: 24 }, (_, index) =>
        product(`p${index}`, `Rosa ${index}`, {
          photos: [{ id: `photo-${index}`, url: `${PHOTOS}/${index}` }],
        }),
      );
      const asked = new Set<number>();
      const page = await open({ path: '/healthz' });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.route(`${PHOTOS}/**`, (route) => {
        asked.add(Number(new URL(route.request().url()).pathname.slice(1)));
        return route.fulfill({ contentType: 'image/svg+xml', body: PIXEL });
      });
      await page.goto(`${browser.url}${PATH}`);
      await page.locator('#arranjos img').first().waitFor({ state: 'attached' });
      await page.waitForLoadState('networkidle');
      return { page, asked };
    }

    it('VITR-56 asks for the photos far from the screen only when the person gets near', async () => {
      const { page, asked } = await openWithPhotos();

      // Half of them at most: how far ahead the browser asks is its own choice.
      expect(asked.size).toBeLessThanOrEqual(12);
      expect(asked.has(23)).toBe(false);
      await findCards(page).nth(23).scrollIntoViewIfNeeded();

      await expect.poll(() => asked.has(23)).toBe(true);
    });
  });

  describe('the header, the top and the footer', () => {
    it.each([390, 1280])(
      'VITR-07 names the store on the tab and the footer (%i px)',
      async (width) => {
        const page = await open({ width });

        expect(await page.getByRole('contentinfo').innerText()).toContain('Casa Jacinta');
        expect(await findHeader(page).getByText('Casa Jacinta').isVisible()).toBe(true);
        expect(await page.title()).toBe('Casa Jacinta');
      },
    );

    it('VITR-08 counts the arrangements of the cart on its icon', async () => {
      const page = await open({ cart: savedCart(2, 3) });

      expect(await findCartLink(page).getAttribute('aria-label')).toBe(
        'Abrir o carrinho, 5 arranjos',
      );
      await findHeader(page).getByText('5', { exact: true }).waitFor();
    });

    it('VITR-08 shows no number on an empty cart', async () => {
      const page = await open();

      expect(await findCartLink(page).getAttribute('aria-label')).toBe('Abrir o carrinho');
      expect(await findHeader(page).getByText(/^\d+$/).count()).toBe(0);
    });

    it('VITR-09 opens the cart of this store', async () => {
      const page = await open();

      await findCartLink(page).click();

      await page.waitForURL(`${browser.url}${PATH}/carrinho`);
    });

    const isAtTop = (page: Page, id: string) =>
      page.waitForFunction(
        (target) => Math.abs(document.getElementById(target)!.getBoundingClientRect().top) < 2,
        id,
      );

    it('VITR-61 takes "Comprar flores" and "Arranjos" to the arrangements', async () => {
      const page = await open();

      await page.getByRole('link', { name: 'Comprar flores' }).click();
      await isAtTop(page, 'arranjos');
      await page.evaluate(() => window.scrollTo(0, 0));
      await findHeader(page).getByRole('link', { name: 'Arranjos' }).click();
      await isAtTop(page, 'arranjos');
    });

    it('VITR-62 takes "Início" to the top', async () => {
      const page = await open();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

      await findHeader(page).getByRole('link', { name: 'Início' }).click();

      await page.waitForFunction(() => window.scrollY === 0);
    });

    it.each([
      ['VITR-63 opens the schedule with an empty cart', undefined],
      ['VITR-64 opens the schedule with items in the cart', savedCart(3)],
    ])('%s, from the button and from the menu', async (_case, cart) => {
      const page = await open({ cart });
      const links = [
        page.getByRole('link', { name: 'Ver horários' }),
        findHeader(page).getByRole('link', { name: 'Horários' }),
      ];

      for (const link of links) {
        expect(await link.getAttribute('href')).toBe(`${PATH}/horario`);
      }
    });

    it('VITR-65 opens a conversation with the store on WhatsApp', async () => {
      const page = await open();

      const contact = findHeader(page).getByRole('link', { name: 'Contato' });

      expect(await contact.getAttribute('href')).toBe('https://wa.me/5541999990000');
    });

    const ADDRESS = 'Rua das Camélias, 210, Batel';
    const setAddress = (address: string | null) => {
      api.stores.get(SLUG)!.pickupAddress = address;
    };

    it.each([390, 1280])(
      'AREA-73 shows the pickup address in the footer, at %i px',
      async (width) => {
        setAddress(ADDRESS);

        const page = await open({ width });

        expect(await page.getByRole('contentinfo').getByText(ADDRESS).isVisible()).toBe(true);
      },
    );

    it.each([390, 1280])(
      'AREA-74 shows no address without one to show, at %i px',
      async (width) => {
        const page = await open({ width });

        expect(await page.getByRole('contentinfo').innerText()).toMatch(
          /^Casa Jacinta\s+Falar com a loja\s+Feito com Florize$/,
        );
        expect(await (await request(PATH)).text()).not.toContain('Camélias');
      },
    );

    it('AREA-73 breaks a long address inside a narrow window', async () => {
      setAddress('Rua'.padEnd(200, 'a'));

      const page = await open({ width: 320 });

      await page.getByRole('contentinfo').getByText('Rua').waitFor();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
    });

    it('VITR-67 VITR-68 shows only the name of the store in the footer, without opening hours', async () => {
      const page = await open({ width: 390 });

      expect(await page.getByRole('contentinfo').innerText()).toMatch(
        /^Casa Jacinta\s+Falar com a loja\s+Feito com Florize$/,
      );
    });

    it.each([390, 1280])(
      'VITR-94 talks to the store from the footer, at %i px, with no message ready',
      async (width) => {
        const page = await open({ width });

        const link = page.getByRole('contentinfo').getByRole('link', { name: 'Falar com a loja' });

        expect(await link.getAttribute('href')).toBe('https://wa.me/5541999990000');
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      },
    );

    const findTop = (page: Page) =>
      page.locator('section').filter({ has: page.getByRole('heading', { level: 1 }) });

    it.each([390, 1280])(
      'MARC-28 opens on the text and the buttons, without a photo or the old phrase (%i px)',
      async (width) => {
        const page = await open({ width });

        expect(await findTitle(page).innerText()).toBe('Escolha o arranjo, o dia e o horário.');
        const text = await findTop(page).innerText();
        expect(text).toContain(
          'Só aparecem horários em que a floricultura consegue preparar seu pedido.',
        );
        expect(text).not.toContain('Flores na hora que você marcar.');
        expect(await findTop(page).locator('img, picture').count()).toBe(0);
        expect(await (await request(PATH)).text()).not.toContain('buque-');
      },
    );

    const boxOf = async (page: Page, name: string) =>
      (await page.getByRole('link', { name }).boundingBox())!;

    it('MARC-26 puts the buttons beside the text, on the light colour of the store', async () => {
      api.stores.get(SLUG)!.brandColor = 'leaf';

      const page = await open({ width: 1280 });
      const title = (await findTitle(page).boundingBox())!;
      const buy = await boxOf(page, 'Comprar flores');
      const times = await boxOf(page, 'Ver horários');

      expect(title.x).toBe(80);
      expect(buy.x).toBeGreaterThan(title.x + title.width);
      expect(times.y).toBe(buy.y);
      const colourOf = (locator: ReturnType<typeof findTop>) =>
        locator.evaluate((node) => getComputedStyle(node).backgroundColor);
      expect(await colourOf(findTop(page))).not.toBe('rgba(0, 0, 0, 0)');
      expect(await colourOf(findSection(page))).toBe('rgba(0, 0, 0, 0)');
    });

    it('MARC-27 stacks the text and two buttons of the same width on a phone', async () => {
      const page = await open({ width: 390 });
      const title = (await findTitle(page).boundingBox())!;
      const buy = await boxOf(page, 'Comprar flores');
      const times = await boxOf(page, 'Ver horários');

      expect(title.x).toBe(20);
      expect(buy.y).toBeGreaterThan(title.y + title.height);
      expect(times.y).toBe(buy.y);
      expect(times.width).toBe(buy.width);
      expect(buy.width).toBe((390 - 40 - 12) / 2);
    });

    it.each([
      ['MARC-26', 1280],
      ['MARC-27', 390],
    ])(
      '%s shows each arrangement in 4 by 5, with the price under the name (%i px)',
      async (_, width) => {
        const page = await open({ width });
        const card = findCards(page).first();

        const photo = (await card.locator('img').boundingBox())!;
        const name = (await card.getByText('Buquê de astromélias').boundingBox())!;
        const price = (await card.getByText('R$\u00a0189,00').boundingBox())!;

        expect(photo.width / photo.height).toBeCloseTo(4 / 5, 2);
        expect(price.y).toBeGreaterThanOrEqual(name.y + name.height);
        expect(price.x).toBe(name.x);
      },
    );

    it('MARC-07 uses a new logo and colour on the next page that is opened', async () => {
      const before = await open();
      expect(await before.locator('[data-brand="rose"]').count()).toBeGreaterThan(0);

      Object.assign(api.stores.get(SLUG)!, {
        logoUrl: 'https://logos.test/nova.png',
        brandColor: 'blue',
      });
      const html = await (await request(PATH)).text();

      expect(html).toContain('data-brand="blue"');
      expect(html).toContain('src="https://logos.test/nova.png"');
      expect(html).not.toContain('data-brand="rose"');
    });

    it('MARC-38 gives each store only its own logo and colour', async () => {
      const own = api.stores.get(SLUG)!;
      Object.assign(own, { logoUrl: 'https://logos.test/casa.png', brandColor: 'leaf' });
      api.stores.set('outra', {
        ...own,
        id: 'outra',
        name: 'Outra',
        logoUrl: 'https://logos.test/outra.png',
        brandColor: 'wine',
      });

      const first = await (await request(PATH)).text();
      const second = await (await request('/loja/outra')).text();

      expect(first).toContain('data-brand="leaf"');
      expect(first).toContain('https://logos.test/casa.png');
      expect(first).not.toMatch(/outra\.png|data-brand="wine"/);
      expect(second).toContain('data-brand="wine"');
      expect(second).toContain('https://logos.test/outra.png');
      expect(second).not.toMatch(/casa\.png|data-brand="leaf"/);
    });

    it('MARC-80 keeps the message and the way to try again when the arrangements fail', async () => {
      api.answer(GET_PRODUCTS, { status: 500 });
      const page = await browser.openPage({ path: PATH });
      pages.push(page);

      await page.getByRole('heading', { name: 'Não foi possível carregar os arranjos' }).waitFor();
      api.followContractOn(GET_PRODUCTS);
      await page.getByRole('button', { name: 'Tentar de novo' }).click();

      await findCards(page).first().waitFor();
    });
  });
  describe('the next time', () => {
    const days = () => api.stores.get(SLUG)!.days;
    const findLine = (page: Page) => page.getByText('Próxima vaga');
    const readLine = async (page: Page) => (await findLine(page).innerText()).replace(/\s+/g, ' ');

    /** Opens the page and waits until the next time was answered and drawn. */
    async function openAnswered(options: PageOptions & { cart?: string } = {}): Promise<Page> {
      const page = await open(options);
      await expect.poll(() => api.received(GET_NEXT_TIME).length).toBe(1);
      await page.waitForLoadState('networkidle');
      return page;
    }

    it('HORA-45 shows the closest possible time, of today', async () => {
      days()[0]!.windows = [fakeWindow('16:00', '18:00', 1)];

      const page = await open();
      await findLine(page).waitFor();

      expect(await readLine(page)).toBe('Próxima vaga: hoje, das 16h às 18h');
    });

    it('HORA-46 writes the short date when it is not today', async () => {
      Object.assign(days()[0]!, { isClosed: true, windows: [] });

      const page = await open();
      await findLine(page).waitFor();

      expect(await readLine(page)).toBe('Próxima vaga: sex., 7 de maio, das 10h às 12h');
    });

    it('HORA-69 asks for 1 arrangement, whatever is in the cart', async () => {
      const page = await openAnswered({ cart: savedCart(3) });
      await findLine(page).waitFor();

      expect(api.requests.filter(({ route }) => route.includes('availability'))).toHaveLength(1);
    });

    it('HORA-45 does not hold the photo, the arrangements or what is below them', async () => {
      Object.assign(days()[0]!, { isClosed: true, windows: [] });
      const { closed, release } = gate();
      api.answer(GET_NEXT_TIME, {
        status: 200,
        body: answerAvailability(days(), new URLSearchParams({ quantity: '1' })).body,
        after: closed,
      });
      const page = await open({ width: 390 });
      const readTop = async () => (await findSection(page).boundingBox())!.y;
      await findSection(page).getByRole('listitem').first().waitFor();
      expect(await findLine(page).count()).toBe(0);
      const before = await readTop();

      release();
      await findLine(page).waitFor();

      // The space of the line was already there.
      expect(await readTop()).toBe(before);
    });

    it.each([
      ['fails', { status: 500 }],
      ['drops the connection', { status: 0, drop: true }],
      ['is not found', { status: 404 }],
    ])('HORA-48 shows the page without the line when the query %s', async (_case, answer) => {
      api.answer(GET_NEXT_TIME, answer);

      const page = await openAnswered();

      expect(await findLine(page).count()).toBe(0);
      expect(await findSection(page).getByRole('listitem').count()).toBeGreaterThan(0);
      expect(await page.getByRole('heading', { level: 1 }).innerText()).toContain(
        'Escolha o arranjo',
      );
    });

    it('HORA-70 has no line without a possible time up to the limit', async () => {
      for (const day of days()) Object.assign(day, { isClosed: true, windows: [] });

      const page = await openAnswered();

      expect(await findLine(page).count()).toBe(0);
    });
  });
});

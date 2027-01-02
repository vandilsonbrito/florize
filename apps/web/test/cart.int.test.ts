import type { Locator, Page, Request } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { PHOTO_URL, product } from './fake-products';
import { SLUG } from './fake-storefront';

const STORE = `/loja/${SLUG}`;
const PATH = `${STORE}/carrinho`;
const CART_KEY = 'florize:cart:store-casa-jacinta';
const LIMIT = 'Cada pedido leva até 20 arranjos.';

function gate() {
  let release = () => {};
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release: () => release() };
}

const line = (productId: string, name: string, changes: object = {}) => ({
  id: `line-${productId}`,
  productId,
  name,
  quantity: 1,
  message: '',
  seenPriceCents: 18900,
  ...changes,
});
const ASTROMELIAS = line('astromelias', 'Buquê de astromélias', { message: 'Parabéns, mãe' });
const ZINIAS = line('zinias', 'Zínias do campo', { seenPriceCents: 11900 });

describe('the cart', () => {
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

  async function open(
    items: object[] | string = [ASTROMELIAS, ZINIAS],
    options: PageOptions = {},
  ): Promise<Page> {
    const value = typeof items === 'string' ? items : JSON.stringify({ version: 1, items: items });
    const page = await browser.openPage({
      path: PATH,
      width: 390,
      storageState: {
        cookies: [],
        origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value }] }],
      },
      ...options,
    });
    pages.push(page);
    // The title only comes after the browser reads the cart.
    await page.getByRole('heading', { level: 1 }).waitFor();
    return page;
  }

  const findTitle = (page: Page) => page.getByRole('heading', { level: 1 });
  const readTitle = (page: Page) => findTitle(page).innerText();
  const findMain = (page: Page) => page.getByRole('main');
  const findItems = (page: Page) =>
    page.getByRole('list', { name: 'Itens do carrinho' }).getByRole('listitem');
  const findItem = (page: Page, name: string) => findItems(page).filter({ hasText: name });
  const readItem = async (page: Page, name: string) =>
    (await findItem(page, name).innerText()).replace(/\s+/g, ' ');
  const findMore = (page: Page, name: string) =>
    page.getByRole('button', { name: `Aumentar a quantidade de ${name}` });
  const findLess = (page: Page, name: string) =>
    page.getByRole('button', { name: `Diminuir a quantidade de ${name}` });
  const findRemove = (page: Page, name: string) =>
    page.getByRole('button', { name: `Remover ${name}` });
  const readSubtotal = async (page: Page) =>
    (await page.getByText('Subtotal').locator('..').innerText()).replace(/\s+/g, ' ');
  const findContinue = (page: Page) =>
    page.getByRole('button', { name: 'Escolher entrega e horário' });
  const findAllArrangements = (page: Page) =>
    page.getByRole('link', { name: 'Ver todos os arranjos' });
  const findBack = (page: Page) => page.getByRole('link', { name: 'Voltar' });

  it('VITR-30 shows each item with its value, its card and its controls', async () => {
    const page = await open();

    expect(await readItem(page, 'Buquê')).toContain('R$ 189,00 Cartão: “Parabéns, mãe”');
    expect(await readItem(page, 'Zínias')).toContain('R$ 119,00 Sem mensagem. Escrever cartão');
    expect(await readSubtotal(page)).toBe('Subtotal R$ 308,00');
    expect(await findMain(page).innerText()).toContain(
      'A taxa de entrega aparece na próxima etapa.',
    );
  });

  it('VITR-30 sends an empty page from the server, and no error when the browser fills it', async () => {
    const html = await (await fetch(`${browser.url}${PATH}`)).text();
    const errors: string[] = [];
    const page = await browser.openPage({ path: '/healthz' });
    pages.push(page);
    page.on(
      'console',
      (message) =>
        message.type() === 'error' && errors.push(`${message.text()} ${message.location().url}`),
    );
    page.on('pageerror', (error) => errors.push(error.message));
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key!, value!),
      [CART_KEY, JSON.stringify({ version: 1, items: [ASTROMELIAS] })],
    );

    await page.goto(`${browser.url}${PATH}`);
    await findItems(page).first().waitFor();
    // Links load their pages ahead: an address that does not answer shows up here too.
    await page.waitForLoadState('networkidle');

    expect(html).not.toContain('Seu carrinho está vazio');
    expect(html).toContain('Carregando o carrinho');
    expect(errors).toEqual([]);
  });

  it.each([
    [[ZINIAS], '1 arranjo no carrinho'],
    [[ASTROMELIAS, ZINIAS], '2 arranjos no carrinho'],
  ])('VITR-31 counts the arrangements in the title', async (items, title) => {
    const page = await open(items);

    expect(await readTitle(page)).toBe(title);
  });

  it('VITR-32 VITR-36 changes the value, the title and the subtotal at once', async () => {
    const page = await open();

    await findMore(page, 'Buquê de astromélias').click();
    expect(await readItem(page, 'Buquê')).toContain('R$ 378,00');
    expect(await readTitle(page)).toBe('3 arranjos no carrinho');
    expect(await readSubtotal(page)).toBe('Subtotal R$ 497,00');
    await findLess(page, 'Buquê de astromélias').click();

    expect(await readSubtotal(page)).toBe('Subtotal R$ 308,00');
  });

  it('VITR-33 does not decrease a quantity of 1', async () => {
    const page = await open([ZINIAS]);
    const less = findLess(page, 'Zínias do campo');

    expect(await less.getAttribute('aria-disabled')).toBe('true');
    await less.click({ force: true });

    expect(await readTitle(page)).toBe('1 arranjo no carrinho');
  });

  it('VITR-34 stops every item at 20 arrangements and says so', async () => {
    const page = await open([{ ...ASTROMELIAS, quantity: 18 }, ZINIAS]);
    expect(await findMain(page).getByText(LIMIT).count()).toBe(0);

    await findMore(page, 'Zínias do campo').click();

    await findMain(page).getByText(LIMIT).waitFor();
    for (const name of ['Zínias do campo', 'Buquê de astromélias']) {
      expect(await findMore(page, name).getAttribute('aria-disabled')).toBe('true');
    }
    await findMore(page, 'Buquê de astromélias').click({ force: true });
    expect(await readTitle(page)).toBe('20 arranjos no carrinho');
  });

  it('VITR-35 removes an item and takes the focus to the title', async () => {
    const page = await open();

    await findRemove(page, 'Zínias do campo').focus();
    await page.keyboard.press('Enter');

    expect(await findItems(page).count()).toBe(1);
    expect(await readTitle(page)).toBe('1 arranjo no carrinho');
    expect(await readSubtotal(page)).toBe('Subtotal R$ 189,00');
    await expectFocusOn(page, findTitle(page));
  });

  it('VITR-38 shows the empty cart when the last item leaves, with the focus on its title', async () => {
    const page = await open([ZINIAS]);

    await findRemove(page, 'Zínias do campo').focus();
    await page.keyboard.press('Enter');

    expect(await readTitle(page)).toBe('Seu carrinho está vazio');
    expect(await findMain(page).innerText()).toContain(
      'Escolha um arranjo e depois marque o dia e o horário.',
    );
    await expectFocusOn(page, findTitle(page));
    expect(await findContinue(page).count()).toBe(0);
  });

  it.each([
    [6, ['Buquê de astromélias', 'Zínias do campo']],
    [1, ['Buquê de astromélias']],
    [0, []],
  ])(
    'VITR-89 suggests the 2 newest of %i arrangements, or the ones there are',
    async (count, names) => {
      const store = api.stores.get(SLUG)!;
      store.products = store.products.slice(0, count);

      const page = await open([]);

      const suggested = await findMain(page).locator('strong').allInnerTexts();
      expect(suggested.map((name) => name.trim())).toEqual(names);
    },
  );

  it('VITR-89 keeps the cart when the suggestions do not load', async () => {
    api.answer(`GET /api/v1/stores/${SLUG}/products?page=1&pageSize=2`, { status: 500 });

    const page = await open([]);

    expect(await readTitle(page)).toBe('Seu carrinho está vazio');
    expect(await findAllArrangements(page).count()).toBe(1);
  });

  it('VITR-39 opens the page of the store from the empty cart', async () => {
    const page = await open([]);

    await findAllArrangements(page).click();

    await page.waitForURL(`${browser.url}${STORE}`);
  });

  it.each([
    ['?de=zinias', `${STORE}/produtos/zinias`],
    ['', STORE],
    ['?de=..%2F..%2Fentrar', STORE],
  ])('VITR-40 goes back to where the person came from (%s)', async (query, address) => {
    const page = await open([ZINIAS], { path: `${PATH}${query}` });

    expect(await findBack(page).getAttribute('href')).toBe(address);
  });

  it('VITR-75 VITR-76 takes each item to its arrangement, without the message', async () => {
    const page = await open();
    const href = (name: string) => page.getByRole('link', { name }).getAttribute('href');

    expect(await href('Editar cartão de Buquê de astromélias')).toBe(
      `${STORE}/produtos/astromelias?item=line-astromelias`,
    );
    expect(await href('Escrever cartão de Zínias do campo')).toBe(
      `${STORE}/produtos/zinias?item=line-zinias`,
    );
  });

  it('VITR-37 takes to the choice of delivery and time', async () => {
    const page = await open();

    await findContinue(page).click();

    await page.waitForURL(`${browser.url}${STORE}/horario`);
  });

  it('VITR-87 says nothing about preparing together with 1 arrangement', async () => {
    const page = await open([ZINIAS]);

    expect(await findMain(page).innerText()).not.toContain('juntos');
  });

  it('VITR-88 asks for as many places as there are arrangements', async () => {
    const page = await open([{ ...ZINIAS, quantity: 3 }, ASTROMELIAS]);

    expect(await findMain(page).innerText()).toContain('pelo menos 4 vagas.');
  });

  it('VITR-41 keeps items, quantities and messages after a reload', async () => {
    const page = await open();
    await findMore(page, 'Zínias do campo').click();

    await page.reload();
    await findItems(page).first().waitFor();

    expect(await readTitle(page)).toBe('3 arranjos no carrinho');
    expect(await readItem(page, 'Buquê')).toContain('Parabéns, mãe');
  });

  it('VITR-42 keeps one cart for each store', async () => {
    const page = await open();
    api.stores.set('outra', { ...api.stores.get(SLUG)!, id: 'outra' });

    await page.goto(`${browser.url}/loja/outra/carrinho`);

    await page.getByRole('heading', { name: 'Seu carrinho está vazio' }).waitFor();
  });

  it('VITR-43 shows what another tab added, and keeps both', async () => {
    const page = await open([ZINIAS]);
    const other = await page.context().newPage();
    await other.goto(`${browser.url}${STORE}/produtos/astromelias`);
    await other.getByRole('button', { name: /R\$/, disabled: false }).click();
    await other.waitForURL(/carrinho/);

    await findItems(page).nth(1).waitFor();
    await findMore(page, 'Zínias do campo').click();

    expect(await readTitle(page)).toBe('3 arranjos no carrinho');
    await other.getByRole('heading', { name: '3 arranjos no carrinho' }).waitFor();
  });

  it.each(['{', '{"version":9,"items":[]}', '{"version":1,"items":[{"id":1}]}'])(
    'VITR-44 opens an empty cart for saved data that cannot be read (%s)',
    async (saved) => {
      const page = await open(saved);

      expect(await readTitle(page)).toBe('Seu carrinho está vazio');
    },
  );

  it('VITR-45 works and warns in a browser that does not keep data', async () => {
    const page = await open([]);
    await page.context().addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new Error('QuotaExceededError');
      };
    });
    await page.goto(`${browser.url}${STORE}/produtos/astromelias`);

    await page.getByRole('button', { name: /R\$/, disabled: false }).click();

    await findItems(page).first().waitFor();
    await page.getByText('O carrinho não será guardado ao fechar a página.').waitFor();
  });

  it('VITR-13 VITR-50 answers 404 for a store that is not published, and keeps the cart', async () => {
    const page = await open();
    api.stores.delete(SLUG);

    const response = await page.reload();

    expect(response!.status()).toBe(404);
    expect(await readTitle(page)).toBe('Página não encontrada');
    expect(await page.evaluate((key) => localStorage.getItem(key), CART_KEY)).toContain('Parabéns');
  });

  it('VITR-47 VITR-48 shows a long name and a long markup message without widening', async () => {
    const name = `Arranjo${'muitocomprido'.repeat(5)}`;
    const message = `<img src=x onerror="window.ran=1">${'a'.repeat(120)}`;
    api.stores.get(SLUG)!.products.push(product('longo', name));
    const page = await open([line('longo', name, { message })], { width: 320 });

    expect(await readItem(page, 'Arranjo')).toContain(message);
    expect(await page.evaluate(() => 'ran' in window)).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });

  const boxOf = async (part: Locator) => (await part.boundingBox())!;
  const scrollWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);
  const findKeepBuying = (page: Page) => page.getByRole('link', { name: 'Continuar comprando' });
  const findSummaryTitle = (page: Page) => page.getByRole('heading', { name: 'Resumo' });

  it.each([900, 1280, 1920])(
    'MARC-48 MARC-42 puts the summary beside the items on a window of %i px',
    async (width) => {
      const page = await open(undefined, { width });

      const item = await boxOf(findItems(page).first());
      const summary = await boxOf(findSummaryTitle(page));
      const button = await boxOf(findContinue(page));

      expect(summary.x).toBeGreaterThan(item.x + item.width);
      expect(button.x).toBe(summary.x);
      expect(summary.y).toBeLessThan(item.y);
      expect(await scrollWidth(page)).toBe(width);
    },
  );

  it('MARC-42 takes the widths of the design on a window of 1280 px', async () => {
    const page = await open(undefined, { width: 1280 });

    const item = await boxOf(findItems(page).first());
    const button = await boxOf(findContinue(page));

    expect([item.x, item.width]).toEqual([80, 616]);
    expect([button.x, button.width]).toEqual([808, 392]);
  });

  it.each([320, 390, 899])(
    'MARC-49 MARC-43 puts the summary after the items on a window of %i px',
    async (width) => {
      const page = await open(undefined, { width });

      const last = await boxOf(findItems(page).last());
      const button = await boxOf(findContinue(page));

      expect(button.y).toBeGreaterThan(last.y + last.height);
      expect(await findSummaryTitle(page).count()).toBe(0);
      expect(await findKeepBuying(page).count()).toBe(0);
      expect(await scrollWidth(page)).toBe(width);
    },
  );

  it('MARC-42 keeps buying from the store on a wide window', async () => {
    const page = await open(undefined, { width: 1280, path: `${PATH}?de=zinias` });

    await findKeepBuying(page).click();

    await page.waitForURL(`${browser.url}${STORE}`);
  });

  it('MARC-58 shows the empty cart in one column, with the brand of the store', async () => {
    const page = await open([], { width: 1280 });

    const box = await boxOf(findMain(page));

    expect([box.x, box.width]).toEqual([360, 560]);
    expect(await findSummaryTitle(page).count()).toBe(0);
    expect(await page.getByRole('banner').innerText()).toContain('Casa Jacinta');
  });

  it.each([320, 390, 1280])('MARC-78 the cart is usable at %i px', async (width) => {
    const page = await open(undefined, { width });
    await expect.poll(() => findContinue(page).isEnabled()).toBe(true);
    await expectUsable(page, 'with items');

    const empty = await open([], { width });
    await expectUsable(empty, 'empty');
  });

  describe('checking the prices', () => {
    const PRODUCTS = `/api/v1/stores/${SLUG}/products`;
    const CHECK = `GET ${PRODUCTS}?ids=astromelias%2Czinias`;
    const FAILED = 'Não foi possível confirmar os preços';
    const asked = () =>
      api.requests.map(({ route }) => route).filter((route) => route.includes('?ids='));
    const sell = () => api.stores.get(SLUG)!.products;
    const reprice = (id: string, priceCents: number) => {
      sell().find((item) => item.id === id)!.priceCents = priceCents;
    };
    const stopSelling = (id: string) => {
      sell().find((item) => item.id === id)!.isAvailable = false;
    };
    const waitForCheck = (page: Page) => expect.poll(() => findContinue(page).isEnabled());
    const readSaved = (page: Page) =>
      page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).items, CART_KEY);

    it('VITR-80 asks for each arrangement once, and never sends the message', async () => {
      const page = await open([ASTROMELIAS, { ...ASTROMELIAS, id: 'two', message: '' }, ZINIAS]);

      await waitForCheck(page).toBe(true);

      expect(asked()).toEqual([CHECK]);
      expect(await page.getByText(FAILED).count()).toBe(0);
      expect(JSON.stringify(api.requests.map(({ route, body }) => route + body))).not.toContain(
        'Parab',
      );
    });

    it('VITR-80 asks for nothing with an empty cart, also after the last item leaves', async () => {
      const empty = await open([]);
      await empty.waitForLoadState('networkidle');
      expect(asked()).toEqual([]);

      const page = await open([ZINIAS]);
      await waitForCheck(page).toBe(true);
      await findRemove(page, 'Zínias do campo').click();
      await expect.poll(() => readTitle(page)).toBe('Seu carrinho está vazio');
      // Nothing to wait for: the test gives a wrong request the time to arrive.
      await page.waitForTimeout(500);

      expect(asked()).toEqual([`GET ${PRODUCTS}?ids=zinias`]);
    });

    it('VITR-80 shows the photo that the check brings', async () => {
      const page = await open([ZINIAS]);

      await findItem(page, 'Zínias').locator('img').waitFor();
    });

    it('VITR-81 shows the saved items and holds the button while it checks', async () => {
      const { promise, release } = gate();
      api.answer(CHECK, { status: 200, body: { items: [] }, after: promise });
      const page = await open();

      await page.getByText('Conferindo os preços').waitFor();
      expect(await readItem(page, 'Buquê')).toContain('R$ 189,00');
      expect(await findContinue(page).isDisabled()).toBe(true);
      release();

      await page.getByText('Conferindo os preços').waitFor({ state: 'detached' });
    });

    it('VITR-82 VITR-36 shows the old and the new price, and adds up the new one', async () => {
      reprice('astromelias', 19900);
      const page = await open();

      await waitForCheck(page).toBe(true);

      const item = await readItem(page, 'Buquê');
      expect(item).toContain('O preço mudou: era R$ 189,00 e agora é R$ 199,00.');
      expect(await readSubtotal(page)).toBe('Subtotal R$ 318,00');
      expect(await readItem(page, 'Zínias')).not.toContain('O preço mudou');
      expect((await readSaved(page))[0].seenPriceCents).toBe(18900);
    });

    it('VITR-83 takes the new price as seen only when the person goes on', async () => {
      reprice('astromelias', 19900);
      const page = await open();
      await waitForCheck(page).toBe(true);
      await page.reload();
      await waitForCheck(page).toBe(true);
      expect(await readItem(page, 'Buquê')).toContain('O preço mudou');

      await findContinue(page).click();
      await page.waitForURL(`${browser.url}${STORE}/horario`);

      expect((await readSaved(page))[0].seenPriceCents).toBe(19900);
    });

    it('VITR-82 keeps a quantity changed while it was checking', async () => {
      const { promise, release } = gate();
      const items = [
        { id: 'astromelias', name: 'Buquê', priceCents: 19900, photoUrl: PHOTO_URL },
        { id: 'zinias', name: 'Zínias', priceCents: 11900, photoUrl: PHOTO_URL },
      ];
      api.answer(CHECK, { status: 200, body: { items }, after: promise });
      const page = await open();

      await findMore(page, 'Buquê de astromélias').click();
      release();
      await waitForCheck(page).toBe(true);

      expect(await readSubtotal(page)).toBe('Subtotal R$ 517,00');
    });

    it('VITR-80 does not take the answer of an older question', async () => {
      const { promise, release } = gate();
      const old = [{ id: 'zinias', name: 'Zínias', priceCents: 100, photoUrl: PHOTO_URL }];
      api.answer(CHECK, { status: 200, body: { items: old }, after: promise });
      const isOld = (request: Request) => request.url().includes('ids=astromelias%2Czinias');
      const page = await open();
      await page.getByText('Conferindo os preços').waitFor();
      // The page may cancel the older question, or take its answer: either one ends it.
      const ended = Promise.race([
        page.waitForEvent('requestfailed', isOld),
        page.waitForEvent('requestfinished', isOld),
      ]);

      // The cart changes, and another question goes out before the first one is answered.
      await findRemove(page, 'Buquê de astromélias').click();
      await waitForCheck(page).toBe(true);
      release();
      await ended;
      // Two frames: an answer that was taken is on the screen by then.
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );

      expect(await readSubtotal(page)).toBe('Subtotal R$ 119,00');
    });

    it('VITR-84 VITR-85 marks what is gone, and asks to remove it before going on', async () => {
      stopSelling('zinias');
      const page = await open();

      await page.getByText('Remova o arranjo indisponível para continuar.').waitFor();
      expect(await readItem(page, 'Zínias')).toContain(
        'Indisponível. Este arranjo não está mais à venda.',
      );
      expect(await findItem(page, 'Zínias').getByRole('button').count()).toBe(1);
      expect(await findItem(page, 'Zínias').getByRole('link').count()).toBe(0);
      expect(await readSubtotal(page)).toBe('Subtotal R$ 189,00');
      expect(await findContinue(page).isDisabled()).toBe(true);
      await findRemove(page, 'Zínias do campo').focus();
      await page.keyboard.press('Enter');

      await waitForCheck(page).toBe(true);
      await expectFocusOn(page, findTitle(page));
    });

    it.each([
      ['the api answers 500', { status: 500 }],
      ['the connection drops', { status: 200, drop: true }],
    ])('VITR-86 keeps the saved prices and lets go on when %s', async (_failure, answer) => {
      api.answer(CHECK, answer);
      const page = await open();

      await page.getByText(FAILED).waitFor();
      expect(await readSubtotal(page)).toBe('Subtotal R$ 308,00');
      expect(await findContinue(page).isEnabled()).toBe(true);
      await findContinue(page).click();

      await page.waitForURL(`${browser.url}${STORE}/horario`);
    });

    it('VITR-86 tries again, and keeps the focus on the page', async () => {
      api.answer(CHECK, { status: 500 });
      const page = await open();
      await page.getByText(FAILED).waitFor();
      api.followContractOn(CHECK);
      reprice('zinias', 12900);

      await page.getByRole('button', { name: 'Tentar de novo' }).focus();
      await page.keyboard.press('Enter');

      await page.getByText('O preço mudou').waitFor();
      expect(await page.getByText(FAILED).count()).toBe(0);
      await expectFocusOn(page, findTitle(page));
    });
  });

  describe('a card of more than one line', () => {
    it('VITR-76 shows the lines as they were typed', async () => {
      const page = await open([{ ...ASTROMELIAS, message: 'Para Ana\nCom amor,\nJoão' }]);

      expect(await findItem(page, 'Buquê').innerText()).toContain(
        'Cartão: “Para Ana\nCom amor,\nJoão”',
      );
    });
  });
});

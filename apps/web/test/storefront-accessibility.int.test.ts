import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable, press, tabTo } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { product } from './fake-products';
import { SLUG } from './fake-storefront';

const TITLE = 'VITR-55 works from 320 to 1,280 px, with the keyboard and without axe violations';
const WIDTHS = [320, 390, 640, 1280];
// A long name in one word, which is the hardest to fit.
const NAME = 'a'.repeat(80);

const STORE = `/loja/${SLUG}`;
const CART = `${STORE}/carrinho`;
const PRODUCT = `${STORE}/produtos/astromelias`;
const CART_KEY = 'florize:cart:store-casa-jacinta';
const PRODUCTS = `/api/v1/stores/${SLUG}/products`;
const GET_STORE = `GET /api/v1/stores/${SLUG}`;
const GET_FIRST = `GET ${PRODUCTS}?page=1&pageSize=24`;
const CHECK = `GET ${PRODUCTS}?ids=astromelias%2Czinias`;
const FAILURE = { status: 500, body: { code: 'INTERNAL_ERROR' } };

const line = (productId: string, name: string, changes: object = {}) => ({
  id: `line-${productId}`,
  productId,
  name,
  quantity: 1,
  message: '',
  seenPriceCents: 18900,
  ...changes,
});
const ASTROMELIAS = line('astromelias', 'Buquê de astromélias', { message: NAME });
const ZINIAS = line('zinias', 'Zínias do campo', { seenPriceCents: 11900 });

function gate() {
  let release = () => {};
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release: () => release() };
}

describe('the storefront, from 320 to 1,280 px', () => {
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
    path: string,
    width = 390,
    items: object[] = [],
    options: PageOptions = {},
  ): Promise<Page> {
    const value = JSON.stringify({ version: 1, items });
    const page = await browser.openPage({
      path,
      width,
      storageState: {
        cookies: [],
        origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value }] }],
      },
      ...options,
    });
    // Below the limit of the test, so that a failure says where it stopped.
    page.setDefaultTimeout(10_000);
    pages.push(page);
    if (!options.stillArriving) await page.waitForLoadState('networkidle');
    return page;
  }

  const findTitle = (page: Page) => page.getByRole('heading', { level: 1 });
  const findButton = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name, exact: true });
  const findLink = (page: Page, name: string | RegExp) =>
    page.getByRole('link', { name, exact: true });
  const findAdd = (page: Page) => findButton(page, /^Adicionar ao carrinho/);
  const findContinue = (page: Page) => findButton(page, 'Escolher entrega e horário');
  const sell = () => api.stores.get(SLUG)!.products;

  it.each(WIDTHS)(`${TITLE}: the page of the store at %i px`, async (width) => {
    const store = api.stores.get(SLUG)!;
    store.name = NAME;
    store.products = [
      product('longo', NAME),
      ...Array.from({ length: 24 }, (_, i) => product(`p${i}`, `Rosa ${i}`)),
    ];
    const page = await open(STORE, width, [ZINIAS]);
    await expectUsable(page, 'with arrangements and a cart');

    api.answer(`GET ${PRODUCTS}?page=2&pageSize=24`, FAILURE);
    await findButton(page, 'Ver mais arranjos').click();
    await page.getByRole('alert').filter({ hasText: 'Não foi possível' }).waitFor();
    await expectUsable(page, 'more arrangements failed');

    store.products = [];
    await expectUsable(await open(STORE, width), 'no arrangements');
  });

  it.each(WIDTHS)(`${TITLE}: the store loading and failed at %i px`, async (width) => {
    const answer = gate();
    api.answer(GET_FIRST, { ...FAILURE, after: answer.promise });
    const page = await open(STORE, width, [], { stillArriving: true, reducedMotion: 'reduce' });
    await page.getByText('Carregando os arranjos').waitFor({ state: 'attached' });
    await page.waitForLoadState('load').catch(() => {});
    await expectUsable(page, 'loading');
    // VITR-53: the blocks stay still for who asks for less movement.
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    answer.release();
    await findButton(page, 'Tentar de novo').waitFor();
    await expectUsable(page, 'arrangements failed');

    api.answer(GET_STORE, FAILURE);
    const down = await open(STORE, width);
    await findButton(down, 'Tentar de novo').waitFor();
    await expectUsable(down, 'store down');
  });

  it.each(WIDTHS)(`${TITLE}: the page of an arrangement at %i px`, async (width) => {
    sell()[0]!.name = NAME;
    sell()[0]!.description = NAME;
    const page = await open(PRODUCT, width, [{ ...ZINIAS, quantity: 19 }]);
    await expectUsable(page, 'limit of 20');

    await page.getByRole('textbox').fill(NAME);
    await page.getByRole('button', { name: 'Aumentar' }).click({ force: true });
    await expectUsable(page, 'with a long message');

    await expectUsable(
      await open(`${PRODUCT}?item=line-astromelias`, width, [ASTROMELIAS]),
      'edit',
    );
    await expectUsable(await open(`${STORE}/produtos/nada`, width), 'not found');
  });

  it.each(WIDTHS)(`${TITLE}: the cart at %i px`, async (width) => {
    const answer = gate();
    api.answer(CHECK, { ...FAILURE, after: answer.promise });
    const page = await open(CART, width, [ASTROMELIAS, ZINIAS], { stillArriving: true });
    await page.getByText('Conferindo os preços').waitFor();
    await expectUsable(page, 'checking the prices');
    answer.release();
    await findButton(page, 'Tentar de novo').waitFor();
    await expectUsable(page, 'check failed');

    api.followContractOn(CHECK);
    sell()[0]!.priceCents = 19900;
    sell()[1]!.isAvailable = false;
    const changed = await open(CART, width, [{ ...ASTROMELIAS, quantity: 19 }, ZINIAS]);
    await changed.getByText('Remova o arranjo indisponível para continuar.').waitFor();
    await expectUsable(changed, 'price changed, unavailable and limit of 20');

    await expectUsable(await open(CART, width), 'empty');
  });

  it.each(WIDTHS)(`${TITLE}: what stands around the cart at %i px`, async (width) => {
    const schedule = await open(`${STORE}/horario`, width, [ZINIAS]);
    await schedule.getByRole('group', { name: 'Dia' }).waitFor();
    await expectUsable(schedule, 'choice of the time');

    const page = await open(PRODUCT, width);
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new Error('QuotaExceededError');
      };
    });
    await findAdd(page).click();
    await page.getByText('O carrinho não será guardado ao fechar a página.').waitFor();
    await expectUsable(page, 'cart not kept');

    api.stores.delete(SLUG);
    await expectUsable(await open(STORE, width), 'store not published');
  });

  it(`${TITLE}: from the store to the cart and back with the keyboard`, async () => {
    const page = await open(STORE, 320);

    await press(page, findLink(page, /Buquê de astromélias/));
    await findAdd(page).waitFor();
    await tabTo(page, page.getByRole('button', { name: 'Aumentar' }));
    await page.keyboard.press('Enter');
    await tabTo(page, page.getByRole('textbox'));
    await page.keyboard.type('Parabéns');
    await press(page, findAdd(page));
    await page.waitForURL(/\/carrinho/);
    await findContinue(page).waitFor();
    await expectFocusOn(page, findTitle(page));

    await press(page, findLink(page, 'Editar cartão de Buquê de astromélias'));
    await findButton(page, /^Salvar alterações/).waitFor();
    await tabTo(page, page.getByRole('textbox'));
    await page.keyboard.type('!');
    await press(page, findButton(page, /^Salvar alterações/));
    await page.waitForURL((address) => address.pathname === CART);
    await findContinue(page).waitFor();
    await expectFocusOn(page, findTitle(page));

    await tabTo(page, page.getByRole('button', { name: /^Aumentar a quantidade/ }));
    await page.keyboard.press('Enter');
    await press(page, page.getByRole('button', { name: /^Remover / }));
    await expectFocusOn(page, findTitle(page));
    await press(page, findLink(page, 'Ver todos os arranjos'));
    await page.waitForURL(`${browser.url}${STORE}`);
  });

  it(`${TITLE}: the photos and the way to the time with the keyboard`, async () => {
    const page = await open(PRODUCT, 1280);
    await tabTo(page, findButton(page, 'Próxima foto'));
    await page.keyboard.press('Enter');
    await page.getByText('2 de 3').waitFor();
    await expectFocusOn(page, findButton(page, 'Próxima foto'));

    const cart = await open(CART, 640, [ZINIAS]);
    await press(cart, findContinue(cart));
    await cart.waitForURL(`${browser.url}${STORE}/horario`);
    await press(cart, findLink(cart, 'Voltar'));
    await cart.waitForURL(`${browser.url}${CART}`);
    await press(cart, findLink(cart, 'Voltar'));
    await cart.waitForURL(`${browser.url}${STORE}`);
  });
});

import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { product } from './fake-products';
import { isFocused } from './forms';

const PATH = '/painel/produtos';
const GET_PRODUCTS = 'GET /api/v1/products?page=1&pageSize=20';

describe('the products', () => {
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

  async function open(path = PATH, width = 1280): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path, width });
    pages.push(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findMain = (page: Page) => page.getByRole('main');
  const findRows = (page: Page) => findMain(page).locator('tbody tr');
  const readRows = async (page: Page) =>
    Promise.all(
      (await findRows(page).all()).map(async (row) =>
        (await row.locator('th, td').allInnerTexts()).map((text) => text.trim()),
      ),
    );
  const findNewProduct = (page: Page) => findMain(page).getByRole('link', { name: 'Novo produto' });
  const findEdit = (page: Page) => findMain(page).getByRole('link', { name: /^Editar/ });

  it('PROD-30 shows each product with price, photos, sale and edit', async () => {
    const page = await open();

    expect(await findMain(page).getByRole('heading', { level: 1 }).innerText()).toBe('Produtos');
    expect(await findMain(page).locator('thead th').allInnerTexts()).toEqual([
      'Produto',
      'Preço',
      'Fotos',
      'À venda',
      '',
    ]);
    const rows = await readRows(page);
    expect(rows).toHaveLength(7);
    expect(rows[0]).toEqual(['Buquê de astromélias', 'R$\u00a0189,00', '3', 'Ligado', 'Editar']);
    expect(rows[6]).toEqual(['Astromélias lilás', 'R$\u00a0139,00', '1', 'Desligado', 'Editar']);
    expect(await findRows(page).first().locator('img').count()).toBe(1);
    expect(await findNewProduct(page).getAttribute('href')).toBe(`${PATH}/novo`);
    expect(await findEdit(page).first().getAttribute('href')).toBe(`${PATH}/astromelias`);
    expect(await findEdit(page).first().getAttribute('aria-label')).toBe(
      'Editar Buquê de astromélias',
    );
  });

  it('PROD-31 counts the products of the store and the ones on sale', async () => {
    const page = await open();

    expect(await findMain(page).locator('header p').innerText()).toBe('7 arranjos, 6 à venda');
  });

  it('PROD-40 gives the staff the list without a way to create or edit', async () => {
    api.person = STAFF;
    const page = await open();

    expect(await findRows(page).count()).toBe(7);
    expect(await findNewProduct(page).count()).toBe(0);
    expect(await findEdit(page).count()).toBe(0);
    expect(
      await findMain(page)
        .getByText(/arquivar/i)
        .count(),
    ).toBe(0);
  });

  it('PROD-57 shows no pages with 20 products or less', async () => {
    api.products = Array.from({ length: 20 }, (_, index) => product(`p${index}`, `Rosa ${index}`));
    const page = await open();

    expect(await findRows(page).count()).toBe(20);
    expect(await page.getByRole('navigation', { name: 'Páginas' }).count()).toBe(0);
  });

  it.each([
    ['owner', 1],
    ['staff', 0],
  ])('PROD-59 says that there is no product yet: %s', async (role, buttons) => {
    if (role === 'staff') api.person = STAFF;
    api.products = [];
    const page = await open();

    const title = findMain(page).getByRole('heading', { name: 'Nenhum arranjo cadastrado' });
    expect(await title.isVisible()).toBe(true);
    expect(await findNewProduct(page).count()).toBe(buttons);
    expect(await findMain(page).getByRole('table').count()).toBe(0);
  });

  it('PROD-60 shows blocks in the shape of the table while loading', async () => {
    const page = await open('/painel/pedidos');
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(GET_PRODUCTS, {
      status: 200,
      body: { items: [], totalItems: 0, summary: { total: 0, onSale: 0 } },
      after,
    });

    await page.getByRole('link', { name: 'Produtos' }).click();

    await page.getByRole('status').getByText('Carregando os produtos').waitFor();
    expect(await findMain(page).getByRole('heading', { level: 1 }).innerText()).toBe('Produtos');
    const blocks = await findMain(page)
      .locator('div:empty')
      .evaluateAll((all) => all.map((block) => block.getBoundingClientRect().height));
    expect(blocks.filter((height) => height >= 60).length).toBeGreaterThanOrEqual(4);
    const text = await findMain(page).innerText();
    expect(text).not.toContain('Não foi possível');
    expect(text).not.toContain('Nenhum arranjo');
    answer();
    await page.getByRole('heading', { name: 'Nenhum arranjo cadastrado' }).waitFor();
  });

  it('PROD-61 offers to try again when the list does not load', async () => {
    api.answer(GET_PRODUCTS, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await open();
    const title = page.getByRole('heading', { name: 'Não foi possível carregar os produtos' });
    await title.waitFor();

    api.followContractOn(GET_PRODUCTS);
    await page.getByRole('button', { name: 'Tentar de novo' }).click();

    await findRows(page).first().waitFor();
    expect(await title.count()).toBe(0);
  });

  it('PROD-62 scrolls only the table in a narrow window', async () => {
    const page = await open(PATH, 320);

    const [pageOverflows, tableOverflows] = await page.evaluate(() => {
      const overflows = (element: Element) => element.scrollWidth > element.clientWidth;
      const region = document.querySelector('table')!.parentElement!;
      return [overflows(document.documentElement), overflows(region)];
    });
    expect(pageOverflows).toBe(false);
    expect(tableOverflows).toBe(true);
  });

  it('PROD-63 shows markup in a name as text', async () => {
    const name = '<img src=x onerror="document.title=1">';
    api.products = [product('x', name)];
    const page = await open();

    expect(await findRows(page).first().locator('th').innerText()).toBe(name);
    expect(await findRows(page).first().locator('img').count()).toBe(1);
    expect(await page.title()).toBe('Produtos');
  });

  it('PROD-64 keeps a neutral space for a product without a photo', async () => {
    api.products = [
      product('sem', 'Sem foto', { photos: [], isAvailable: false }),
      product('com', 'Com foto'),
    ];
    const page = await open();

    const first = findRows(page).first();
    expect(await first.locator('img').count()).toBe(0);
    expect((await readRows(page))[0]![2]).toBe('0');
    const readStart = (row: number) =>
      findRows(page)
        .nth(row)
        .getByText(row === 0 ? 'Sem foto' : 'Com foto')
        .evaluate((element) => element.getBoundingClientRect().left);
    expect(await readStart(0)).toBe(await readStart(1));
  });

  const many = () =>
    Array.from({ length: 21 }, (_, index) =>
      product(`p${index}`, index === 20 ? 'Tulipa solitária' : `Rosa ${index}`),
    );
  const findSearch = (page: Page) => page.getByLabel('Buscar produto', { exact: true });
  const readNames = async (page: Page) => (await readRows(page)).map(([name]) => name);
  const readSearches = () =>
    api.requests.map(({ route }) => route).filter((route) => route.includes('search='));
  const readAddress = (page: Page) => new URL(page.url()).search;

  it('PROD-53 searches once, after a pause, from the first page', async () => {
    api.products = many();
    const page = await open(`${PATH}?pagina=2`);

    await findSearch(page).pressSequentially('solitaria', { delay: 60 });

    // The second page already had only this product, so the address says when the search is done.
    await expect.poll(() => readAddress(page)).toBe('?busca=solitaria');
    expect(await readNames(page)).toEqual(['Tulipa solitária']);
    expect(readSearches()).toEqual(['GET /api/v1/products?page=1&pageSize=20&search=solitaria']);
    expect(await findMain(page).locator('header p').innerText()).toBe('21 arranjos, 21 à venda');
  });

  it('PROD-53 shows the last search, even when an older one answers later', async () => {
    const page = await open();
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(`${GET_PRODUCTS}&search=tu`, { status: 500, body: {}, after });

    await findSearch(page).fill('tu');
    await expect.poll(readSearches).toHaveLength(1);
    await findSearch(page).fill('cravos');
    await expect.poll(() => readNames(page)).toEqual(['Cravos rosa']);
    answer();
    await page.waitForLoadState('networkidle');

    expect(await readNames(page)).toEqual(['Cravos rosa']);
    expect(await findSearch(page).inputValue()).toBe('cravos');
  });

  it('PROD-53 brings the earlier search back with the back button', async () => {
    const page = await open();
    await findSearch(page).fill('tulipas');
    await expect.poll(() => readNames(page)).toEqual(['Tulipas']);
    await findSearch(page).fill('cravos');
    await expect.poll(() => readNames(page)).toEqual(['Cravos rosa']);

    await page.goBack();

    await expect.poll(() => readNames(page)).toEqual(['Tulipas']);
    expect(await findSearch(page).inputValue()).toBe('tulipas');
  });

  it('PROD-53 keeps the person on another page left during the pause', async () => {
    const page = await open();
    await findSearch(page).fill('tulipas');

    await page.getByRole('link', { name: 'Pedidos' }).click();
    await page.getByRole('heading', { level: 1, name: 'Pedidos' }).waitFor();
    await page.waitForTimeout(600);

    expect(new URL(page.url()).pathname).toBe('/painel/pedidos');
  });

  it('PROD-54 shows the whole list again, from the first page', async () => {
    api.products = many();
    const page = await open(`${PATH}?busca=solitaria`);
    expect(await findSearch(page).inputValue()).toBe('solitaria');

    await findSearch(page).fill('');

    await expect.poll(() => findRows(page).count()).toBe(20);
    expect(readAddress(page)).toBe('');
  });

  it('PROD-55 says what was not found, and offers to clear the search', async () => {
    const page = await open();
    await findSearch(page).fill('girassol');
    const title = findMain(page).getByRole('heading', { name: 'Nada encontrado para “girassol”' });
    await title.waitFor();
    expect(await findMain(page).getByRole('table').count()).toBe(0);

    await findMain(page).getByRole('button', { name: 'Limpar busca' }).click();

    await expect.poll(() => findRows(page).count()).toBe(7);
    expect(await findSearch(page).inputValue()).toBe('');
    expect(await isFocused(findSearch(page))).toBe(true);
  });

  it('PROD-56 shows 20 products by page, with the previous and the next one', async () => {
    api.products = many();
    const page = await open();
    expect(await findRows(page).count()).toBe(20);

    await page.getByRole('button', { name: 'Próxima página' }).click();
    await expect.poll(() => readNames(page)).toEqual(['Tulipa solitária']);
    expect(readAddress(page)).toBe('?pagina=2');

    await page.getByRole('button', { name: 'Página anterior' }).click();
    await expect.poll(() => findRows(page).count()).toBe(20);
    expect(readAddress(page)).toBe('');
  });

  it.each([
    ['?pagina=9', '?pagina=2', 1],
    ['?busca=rosa&pagina=9', '?busca=rosa', 20],
    ['?pagina=abc', '?pagina=abc', 20],
  ])('PROD-56 opens the last page instead of one that is gone: %s', async (from, to, rows) => {
    api.products = many();
    const page = await open(`${PATH}${from}`);

    await expect.poll(() => readAddress(page)).toBe(to);
    await expect.poll(() => findRows(page).count()).toBe(rows);
  });
});

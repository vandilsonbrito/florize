import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { product } from './fake-products';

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
});

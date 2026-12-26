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

  it('PROD-54 goes to the first page when the search is cleared on the second one', async () => {
    api.products = Array.from({ length: 25 }, (_, i) => product(`rosa-${i}`, `Rosa ${i}`));
    const page = await open(`${PATH}?busca=rosa&pagina=2`);
    expect(await findRows(page).count()).toBe(5);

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

  const findSwitch = (page: Page, name: string) =>
    page.getByRole('switch', { name: `${name} à venda`, exact: true });
  const readSwitch = (page: Page, name: string) => findSwitch(page, name).innerText();
  const readSubtitle = (page: Page) => findMain(page).locator('header p').innerText();
  const putAvailability = (id: string) => `PUT /api/v1/products/${id}/availability`;
  const readSent = (id: string) =>
    api.received(putAvailability(id)).map(({ body }) => JSON.parse(body) as unknown);

  /** An answer that waits until the test lets it go. */
  function holdAnswer(route: string, status: number, body?: unknown): () => void {
    let release = () => {};
    const after = new Promise<void>((resolve) => (release = resolve));
    api.answer(route, { status, body, after });
    return release;
  }

  it.each([
    ['PROD-32', 'owner'],
    ['PROD-34', 'staff'],
  ])('%s turns a product off before the answer: %s', async (_id, role) => {
    if (role === 'staff') api.person = STAFF;
    const page = await open();
    const release = holdAnswer(putAvailability('tulipas'), 204);

    await findSwitch(page, 'Tulipas').click();

    expect(await readSwitch(page, 'Tulipas')).toBe('Desligado');
    expect(await readSubtitle(page)).toBe('7 arranjos, 5 à venda');
    await expect.poll(() => readSent('tulipas')).toEqual([{ isAvailable: false }]);
    release();
  });

  it.each(['owner', 'staff'])('PROD-33 turns a product on, for the %s', async (role) => {
    if (role === 'staff') api.person = STAFF;
    const page = await open();

    await findSwitch(page, 'Astromélias lilás').click();

    // The list is read again, so what others changed shows up.
    await expect.poll(() => api.received(GET_PRODUCTS)).toHaveLength(2);
    await page.waitForLoadState('networkidle');
    expect(await readSwitch(page, 'Astromélias lilás')).toBe('Ligado');
    expect(await readSubtitle(page)).toBe('7 arranjos, 7 à venda');
    expect(api.products.find(({ id }) => id === 'lilas')?.isAvailable).toBe(true);
  });

  it('PROD-32 ends at the last thing asked, after several clicks', async () => {
    const page = await open();
    const release = holdAnswer(putAvailability('tulipas'), 204);

    await findSwitch(page, 'Tulipas').click();
    await findSwitch(page, 'Tulipas').click();
    expect(await readSwitch(page, 'Tulipas')).toBe('Ligado');
    await findSwitch(page, 'Tulipas').click();
    await expect.poll(() => readSent('tulipas')).toHaveLength(1);
    api.followContractOn(putAvailability('tulipas'));
    release();
    await page.waitForLoadState('networkidle');

    // The held answer did not change the fake, so the last request is the one that does.
    expect(await readSwitch(page, 'Tulipas')).toBe('Desligado');
    expect(readSent('tulipas')).toEqual([{ isAvailable: false }]);
  });

  it('PROD-32 sends the change asked while another one was on the way, after it', async () => {
    const page = await open();
    const release = holdAnswer(putAvailability('tulipas'), 204);

    await findSwitch(page, 'Tulipas').click();
    await expect.poll(() => readSent('tulipas')).toHaveLength(1);
    await findSwitch(page, 'Tulipas').click();
    // Not sent while the first one has no answer: they could arrive in the other order.
    await page.waitForTimeout(300);
    expect(readSent('tulipas')).toHaveLength(1);
    api.followContractOn(putAvailability('tulipas'));
    release();

    await expect
      .poll(() => readSent('tulipas'))
      .toEqual([{ isAvailable: false }, { isAvailable: true }]);
    await page.waitForLoadState('networkidle');
    expect(await readSwitch(page, 'Tulipas')).toBe('Ligado');
  });

  it.each([
    ['an error of the server', () => api.answer(putAvailability('tulipas'), { status: 500 })],
    ['an api that does not answer', () => (api.isOff = true)],
  ])('PROD-37 goes back and says that nothing was saved: %s', async (_name, fail) => {
    const page = await open();
    fail();

    await findSwitch(page, 'Tulipas').click();

    const alert = findMain(page).getByRole('alert');
    await alert.waitFor();
    expect(await alert.innerText()).toContain('A mudança em Tulipas não foi salva');
    expect(await readSwitch(page, 'Tulipas')).toBe('Ligado');
    expect(await readSubtitle(page)).toBe('7 arranjos, 6 à venda');

    api.isOff = false;
    api.followContractOn(putAvailability('tulipas'));
    await findSwitch(page, 'Tulipas').click();
    await expect.poll(() => alert.count()).toBe(0);
    // Or it would change the products of the next test.
    await expect.poll(() => readSent('tulipas')).toHaveLength(2);
  });

  it('PROD-77 keeps a product without a photo off, and says why', async () => {
    api.products = [product('sem', 'Sem foto', { photos: [], isAvailable: false })];
    const page = await open();

    await findSwitch(page, 'Sem foto').click();

    const alert = findMain(page).getByRole('alert');
    await alert.waitFor();
    expect(await alert.innerText()).toContain(
      'Este produto precisa de uma foto para ficar à venda.',
    );
    expect(await readSwitch(page, 'Sem foto')).toBe('Desligado');
    expect(await readSubtitle(page)).toBe('1 arranjo, 0 à venda');
  });

  it('PROD-51 says that the product was archived, and takes it from the list', async () => {
    const page = await open();
    api.products = api.products.filter(({ id }) => id !== 'tulipas');
    api.answer(putAvailability('tulipas'), { status: 409, body: { code: 'PRODUCT_ARCHIVED' } });

    await findSwitch(page, 'Tulipas').click();

    await expect.poll(() => findRows(page).count()).toBe(6);
    expect(await findMain(page).getByRole('alert').innerText()).toContain(
      'Este produto foi arquivado.',
    );
    // The switch that had the focus left the page with the row.
    expect(await isFocused(findMain(page).getByRole('heading', { level: 1 }))).toBe(true);
  });

  it.each([
    ['girassol', 'Nada encontrado para “girassol”.'],
    ['tulipas', '1 arranjo encontrado'],
    ['astrom', '2 arranjos encontrados'],
  ])('PROD-66 announces what the search for "%s" found', async (search, message) => {
    const page = await open();
    const region = findMain(page)
      .getByRole('status')
      .filter({ hasText: /encontrad/i });
    // The region is there before the search, or a screen reader could miss what enters it.
    const status = await findMain(page).getByRole('status').first().elementHandle();

    await findSearch(page).fill(search);

    await expect.poll(() => region.allInnerTexts()).toEqual([message]);
    expect(await status?.innerText()).toBe(message);
  });
});

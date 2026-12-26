import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { area } from './fake-areas';

const PATH = '/painel/areas';
const GET_AREAS = 'GET /api/v1/store/areas?page=1&pageSize=100';

describe('the delivery areas', () => {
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
    // Shorter than the limit of a test, so the error tells which step stopped.
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findMain = (page: Page) => page.getByRole('main');
  const findRows = (page: Page) => findMain(page).locator('tbody tr');
  const readRows = (page: Page) =>
    findRows(page).evaluateAll((rows) =>
      (rows as HTMLTableRowElement[]).map((row) =>
        [...row.cells].map((cell) => cell.innerText.trim()),
      ),
    );

  it('AREA-01 opens from the menu with every area of the store, on and off', async () => {
    const page = await open('/painel/pedidos');

    await page.getByRole('link', { name: 'Áreas de entrega' }).click();
    await findRows(page).first().waitFor();

    const main = findMain(page);
    expect(await main.getByRole('heading', { level: 1 }).innerText()).toBe('Áreas de entrega');
    expect(await main.locator('header p').innerText()).toBe('Faixas de CEP, com taxa fixa');
    expect(await main.locator('thead th').allInnerTexts()).toEqual([
      'Área',
      'CEP de',
      'CEP até',
      'Taxa',
      'Situação',
      '',
    ]);
    expect(await readRows(page)).toEqual([
      ['Batel', '80420-000', '80440-999', 'R$\u00a018,00', 'Ligado', 'Editar'],
      ['Centro', '80010-000', '80060-999', 'R$\u00a015,00', 'Ligado', 'Editar'],
      ['Água Verde', '80240-000', '80250-999', 'R$\u00a020,00', 'Ligado', 'Editar'],
      ['Santa Felicidade', '82020-000', '82030-999', 'R$\u00a032,00', 'Desligado', 'Editar'],
    ]);
    expect(await main.getByRole('link', { name: 'Nova área' }).getAttribute('href')).toBe(
      `${PATH}/novo`,
    );
    expect(await main.getByRole('link', { name: 'Editar Batel' }).getAttribute('href')).toBe(
      `${PATH}/batel`,
    );
    await expectUsable(page, 'list');
  });

  it('AREA-64 keeps the order of registration, which the api gives', async () => {
    api.areas = [
      area('Zona Sul', '81000000', '81000999', 100),
      area('Ahú', '80000000', '80000999', 9),
    ];

    const page = await open();
    await findRows(page).first().waitFor();

    expect((await readRows(page)).map(([name]) => name)).toEqual(['Zona Sul', 'Ahú']);
  });

  it('AREA-47 shows the 8 numbers of a CEP that begins with zero', async () => {
    api.areas = [area('Sé', '01001000', '01001999', 1000)];

    const page = await open();
    await findRows(page).first().waitFor();

    expect((await readRows(page))[0]!.slice(1, 3)).toEqual(['01001-000', '01001-999']);
  });

  it('AREA-49 says that there is no area, and offers a new one', async () => {
    api.areas = [];

    const page = await open();

    await page.getByRole('heading', { name: 'Nenhuma área cadastrada' }).waitFor();
    expect(await findMain(page).getByRole('link', { name: 'Nova área' }).isVisible()).toBe(true);
    expect(await findMain(page).getByRole('table').count()).toBe(0);
    await expectUsable(page, 'empty');
  });

  it('AREA-50 shows the loading blocks, and no empty list, while the areas come', async () => {
    let release = () => {};
    api.answer(GET_AREAS, {
      status: 200,
      body: { items: [], totalItems: 0 },
      after: new Promise<void>((resolve) => (release = resolve)),
    });
    const page = await browser.openPage({ ...SIGNED_IN, path: PATH });
    pages.push(page);

    await page.getByRole('status').filter({ hasText: 'Carregando as áreas' }).waitFor();

    expect(await findMain(page).getByRole('table').count()).toBe(0);
    expect(await page.getByRole('heading', { name: 'Nenhuma área cadastrada' }).count()).toBe(0);
    release();
    await page.getByRole('heading', { name: 'Nenhuma área cadastrada' }).waitFor();
  });

  it('AREA-51 says that the areas did not load, and tries again', async () => {
    api.answer(GET_AREAS, { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } });
    const page = await open();
    await page.getByRole('heading', { name: 'Não foi possível carregar as áreas' }).waitFor();
    await expectUsable(page, 'failure');

    api.followContractOn(GET_AREAS);
    await page.getByRole('button', { name: 'Tentar de novo' }).click();

    await findRows(page).first().waitFor();
    expect(await findRows(page).count()).toBe(4);
  });

  it('AREA-56 shows all of more than 100 areas, read 100 at a time', async () => {
    api.areas = Array.from({ length: 101 }, (_, index) => {
      const cep = String(10_000_000 + index);
      return area(`Área ${index + 1}`, cep, cep, 500);
    });

    const page = await open();
    await findRows(page).nth(100).waitFor();

    expect(await findRows(page).count()).toBe(101);
    expect(api.received(GET_AREAS)).toHaveLength(1);
    expect(api.received('GET /api/v1/store/areas?page=2&pageSize=100')).toHaveLength(1);
  });

  it('AREA-34 closes the areas to the staff, without reading them', async () => {
    api.person = STAFF;

    const page = await open();

    await page
      .getByRole('heading', { name: 'Só a dona ou o dono pode abrir as áreas de entrega' })
      .waitFor();
    expect(await findMain(page).innerText()).not.toContain('Batel');
    expect(api.requests.filter(({ route }) => route.includes('/store/areas'))).toHaveLength(0);
  });

  it('AREA-55 scrolls the table in its own space, and never the page', async () => {
    const page = await open(PATH, 320);
    await findRows(page).first().waitFor();

    const region = findMain(page).getByRole('region', { name: 'Áreas de entrega' });
    expect(await region.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(
      true,
    );
    await expectUsable(page, 'narrow list');
  });

  const findSwitch = (page: Page, name: string) =>
    findMain(page).getByRole('switch', { name: `Entrega em ${name}` });
  const findAlert = (page: Page) => findMain(page).getByRole('alert');
  const switchRoute = (id: string) => `PUT /api/v1/store/areas/${id}/active`;

  it.each([
    ['AREA-06', 'Batel', 'batel', false, 'Desligado'],
    ['AREA-07', 'Santa Felicidade', 'santa-felicidade', true, 'Ligado'],
  ])('%s turns %s, and keeps its place', async (_criterion, name, id, isActive, text) => {
    const page = await open();

    await findSwitch(page, name).click();

    await findSwitch(page, name).filter({ hasText: text }).waitFor();
    await expect.poll(() => api.received(switchRoute(id)).length).toBe(1);
    expect(JSON.parse(api.received(switchRoute(id))[0]!.body)).toEqual({ isActive });
    await page.reload();
    await findSwitch(page, name).filter({ hasText: text }).waitFor();
    expect((await readRows(page)).map(([first]) => first)).toEqual([
      'Batel',
      'Centro',
      'Água Verde',
      'Santa Felicidade',
    ]);
    expect(await findAlert(page).count()).toBe(0);
  });

  it('AREA-55 keeps each CEP in one line, with a name that has no space to break at', async () => {
    api.areas.push(area('a'.repeat(60), '82000000', '82000999', 100));
    const page = await open(PATH, 640);
    await findRows(page).first().waitFor();

    // A text that breaks has one box for each of its lines.
    const lines = await findRows(page)
      .locator('td')
      .filter({ hasText: /^\d{5}-\d{3}$/ })
      .evaluateAll((cells) =>
        cells.map((cell) => {
          const range = document.createRange();
          range.selectNodeContents(cell);
          return new Set([...range.getClientRects()].map(({ top }) => top)).size;
        }),
      );

    expect(lines).toEqual(Array(10).fill(1));
  });

  it('AREA-06 sends one change at a time', async () => {
    let release = () => {};
    const after = new Promise<void>((resolve) => (release = resolve));
    api.answer(switchRoute('batel'), { status: 204, after });
    const page = await open();

    await findSwitch(page, 'Batel').click();
    await findSwitch(page, 'Batel').filter({ hasText: 'Desligado' }).waitFor();
    await findSwitch(page, 'Batel').click();
    release();

    await page.waitForLoadState('networkidle');
    expect(api.received(switchRoute('batel'))).toHaveLength(1);
    expect(await findSwitch(page, 'Batel').innerText()).toBe('Desligado');
  });

  it('AREA-08 turns the switch back and names the area that the range crosses', async () => {
    api.areas.push(area('Batel novo', '80440000', '80450999', 2500, false));
    const page = await open();

    await findSwitch(page, 'Batel novo').click();

    await findAlert(page).waitFor();
    expect(await findAlert(page).innerText()).toContain('A mudança em Batel novo não foi salva');
    expect(await findAlert(page).innerText()).toContain(
      'A faixa cruza com a da área Batel, de 80420-000 a 80440-999.',
    );
    expect(await findSwitch(page, 'Batel novo').getAttribute('aria-checked')).toBe('false');
    await expectUsable(page, 'refused switch');
  });

  it.each([
    ['fails', { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } }],
    ['gets no answer', { status: 0, drop: true }],
  ])('AREA-52 turns the switch back when the change %s', async (_case, answer) => {
    api.answer(switchRoute('batel'), answer);
    const page = await open();

    await findSwitch(page, 'Batel').click();

    await findAlert(page).filter({ hasText: 'A mudança em Batel não foi salva' }).waitFor();
    expect(await findAlert(page).innerText()).toContain('Não foi possível mudar a área agora.');
    expect(await findSwitch(page, 'Batel').innerText()).toBe('Ligado');
  });

  it('AREA-59 keeps on the last way to receive of a published store, and says why', async () => {
    api.answer(switchRoute('batel'), { status: 409, body: { code: 'STORE_INCOMPLETE' } });
    const page = await open();

    await findSwitch(page, 'Batel').click();

    await findAlert(page).filter({ hasText: 'A mudança em Batel não foi salva' }).waitFor();
    expect(await findAlert(page).innerText()).toContain(
      'Ligue a retirada ou outra área, ou despublique a loja, antes de desligar esta.',
    );
    expect(await findSwitch(page, 'Batel').innerText()).toBe('Ligado');
  });
});

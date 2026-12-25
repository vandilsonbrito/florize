import { readFile } from 'node:fs/promises';
import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { product, type ProductBody } from './fake-products';
import { isFocused, readDescription, waitForForm } from './forms';

const LIST = '/painel/produtos';
const NEW = `${LIST}/novo`;
const EDIT = `${LIST}/tulipas`;
const POST = 'POST /api/v1/products';
const PUT = 'PUT /api/v1/products/tulipas';
const NOTHING_SAVED = 'Nada foi salvo';

const photo = await readFile(new URL('../src/app/componentes/photos/cravos.jpg', import.meta.url));
const jpg = (name: string) => ({ name, mimeType: 'image/jpeg', buffer: photo });

describe('the form of a product', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    const tulips = api.products.find(({ id }) => id === 'tulipas')!;
    tulips.description = 'Dez tulipas.';
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(path = EDIT): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path });
    pages.push(page);
    if (path !== LIST) await waitForForm(page);
    return page;
  }

  const find = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const findName = (page: Page) => find(page, 'Nome');
  const findDescription = (page: Page) => page.getByLabel(/^Descrição/);
  const findPrice = (page: Page) => find(page, 'Preço (R$)');
  const findSwitch = (page: Page) => page.getByRole('switch', { name: 'À venda na loja' });
  const findSave = (page: Page) => page.getByRole('button', { name: /Salvar produto|Salvando/ });
  const findPhotos = (page: Page) => page.getByRole('main').getByRole('img');
  const choose = (page: Page, ...names: string[]) =>
    page.locator('input[type=file]').setInputFiles(names.map(jpg));
  const readBodies = (route: string) =>
    api.received(route).map(({ body }) => JSON.parse(body) as ProductBody);
  const waitForList = (page: Page) => page.waitForURL((url) => url.pathname === LIST);
  const readRow = async (page: Page, name: string) =>
    (await page.getByRole('row').filter({ hasText: name }).locator('th, td').allInnerTexts()).map(
      (text) => text.trim(),
    );
  const readValues = async (page: Page) => [
    await findName(page).inputValue(),
    await findDescription(page).inputValue(),
    await findPrice(page).inputValue(),
  ];

  async function fill(page: Page, name: string, price: string, description = ''): Promise<void> {
    await findName(page).fill(name);
    await findDescription(page).fill(description);
    await findPrice(page).fill(price);
  }

  async function save(page: Page): Promise<void> {
    await findSave(page).click();
    await waitForList(page);
    await page.getByRole('table').waitFor();
  }

  it('PROD-01 opens the form filled with what is saved', async () => {
    const page = await open(LIST);

    await page.getByRole('link', { name: 'Editar Tulipas' }).click();
    await findName(page).waitFor();

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Editar produto');
    expect(await page.locator('header div p').innerText()).toBe('Tulipas');
    expect(await readValues(page)).toEqual(['Tulipas', 'Dez tulipas.', '159,00']);
    expect(await findSwitch(page).getAttribute('aria-checked')).toBe('true');
    expect(await findPhotos(page).count()).toBe(4);
    expect(await page.title()).toBe('Editar produto');
    // Still inside the area of the menu.
    expect(await page.getByRole('complementary').locator('[aria-current="page"]').innerText()).toBe(
      'Produtos',
    );
  });

  it('PROD-02 PROD-67 opens the same form empty and on sale for a new product', async () => {
    const page = await open(LIST);

    await page.getByRole('link', { name: 'Novo produto' }).click();
    await findName(page).waitFor();

    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Novo produto');
    expect(await readValues(page)).toEqual(['', '', '']);
    expect(await findPhotos(page).count()).toBe(0);
    expect(await findSwitch(page).innerText()).toBe('Ligado');
  });

  it('PROD-03 PROD-11 creates one product and shows it in the list', async () => {
    const page = await open(NEW);
    await fill(page, 'Girassóis', '189,00', 'Cinco girassóis.');
    await choose(page, 'a.jpg');
    await expect.poll(() => findPhotos(page).count()).toBe(1);

    await save(page);

    expect(readBodies(POST)).toEqual([
      {
        id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
        name: 'Girassóis',
        description: 'Cinco girassóis.',
        priceCents: 18900,
        isAvailable: true,
        photoIds: ['photo-1'],
      },
    ]);
    expect(await readRow(page, 'Girassóis')).toEqual([
      'Girassóis',
      'R$\u00a0189,00',
      '1',
      'Ligado',
      'Editar',
    ]);
  });

  it('PROD-04 PROD-72 saves all the data of the form, and the list shows it', async () => {
    const page = await open(LIST);
    await page.getByRole('link', { name: 'Editar Tulipas' }).click();
    await findName(page).waitFor();
    await fill(page, 'Tulipas brancas', '1.890,5', 'Doze tulipas.');

    await save(page);

    expect(readBodies(PUT)).toEqual([
      {
        name: 'Tulipas brancas',
        description: 'Doze tulipas.',
        priceCents: 189050,
        photoIds: ['tulipas-photo-0', 'tulipas-photo-1', 'tulipas-photo-2', 'tulipas-photo-3'],
      },
    ]);
    expect((await readRow(page, 'Tulipas brancas'))[1]).toBe('R$\u00a01.890,50');
  });

  it('PROD-05 leaves with "Cancelar" without changing anything', async () => {
    const page = await open();
    await fill(page, 'Outro nome', '1');
    await findSwitch(page).click();
    await page.getByRole('button', { name: 'Remover foto 1' }).click();
    await choose(page, 'a.jpg');
    await expect.poll(() => findPhotos(page).count()).toBe(4);

    await page.getByRole('button', { name: 'Cancelar' }).click();
    await waitForList(page);
    await page.getByRole('table').waitFor();

    expect(api.requests.map(({ route }) => route)).not.toContain(PUT);
    expect(await readRow(page, 'Tulipas')).toEqual([
      'Tulipas',
      'R$\u00a0159,00',
      '4',
      'Ligado',
      'Editar',
    ]);
  });

  it('PROD-06 PROD-39 sends the switch only when saving, and only if it was touched', async () => {
    const page = await open();

    await findSwitch(page).click();
    expect(await findSwitch(page).innerText()).toBe('Desligado');
    await page.waitForTimeout(300);
    expect(api.requests.filter(({ route }) => route.startsWith('PUT'))).toEqual([]);
    await save(page);

    expect(readBodies(PUT)[0]?.isAvailable).toBe(false);
  });

  it('PROD-39 keeps what another person set while the form was open', async () => {
    const page = await open();
    api.products.find(({ id }) => id === 'tulipas')!.isAvailable = false;

    await save(page);

    expect(readBodies(PUT)[0]).not.toHaveProperty('isAvailable');
    expect((await readRow(page, 'Tulipas'))[3]).toBe('Desligado');
  });

  it('PROD-07 PROD-08 shows "Salvando" and sends once, however many clicks', async () => {
    const page = await open(NEW);
    await fill(page, 'Girassóis', '10');
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));

    await findSave(page).click();
    await expect.poll(() => findSave(page).innerText()).toBe('Salvando');
    await findSave(page).click({ force: true });
    await findPrice(page).press('Enter');
    await page.waitForTimeout(300);
    api.hold = undefined;
    answer();

    await waitForList(page);
    expect(api.received(POST)).toHaveLength(1);
  });

  it('PROD-08 PROD-12 keeps what was typed after a failure, and tries with the same id', async () => {
    const page = await open(NEW);
    await fill(page, 'Girassóis', '10', 'Cinco.');
    await choose(page, 'a.jpg');
    await expect.poll(() => findPhotos(page).count()).toBe(1);
    api.answer(POST, { status: 500, drop: true });

    await findSave(page).click();

    const alert = page.getByRole('alert').filter({ hasText: NOTHING_SAVED });
    await alert.waitFor();
    expect(await readValues(page)).toEqual(['Girassóis', 'Cinco.', '10']);
    expect(await findPhotos(page).count()).toBe(1);
    api.followContractOn(POST);
    await save(page);
    const ids = readBodies(POST).map(({ id }) => id);
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
    expect(api.products.filter(({ name }) => name === 'Girassóis')).toHaveLength(1);
  });

  it('PROD-08 PROD-67 puts on sale a new product whose first answer was lost', async () => {
    const page = await open(NEW);
    await fill(page, 'Girassóis', '10');
    // The api stores the product, and the answer does not arrive.
    await page.route('**/api/v1/products', async (route) => {
      await route.fetch();
      await route.abort();
    });
    await findSave(page).click();
    await page.getByRole('alert').filter({ hasText: NOTHING_SAVED }).waitFor();
    expect(api.products.find(({ name }) => name === 'Girassóis')?.isAvailable).toBe(false);
    await page.unroute('**/api/v1/products');
    await choose(page, 'a.jpg');
    await expect.poll(() => findPhotos(page).count()).toBe(1);
    expect(await findSwitch(page).innerText()).toBe('Ligado');

    await save(page);

    expect((await readRow(page, 'Girassóis'))[3]).toBe('Ligado');
  });

  it.each([
    [500, 'INTERNAL_ERROR'],
    [503, 'PHOTO_STORAGE_UNAVAILABLE'],
  ])('PROD-12 says that nothing was saved after a %i', async (status, code) => {
    const page = await open();
    await findName(page).fill('Novo nome');
    api.answer(PUT, { status, body: { code } });

    await findSave(page).click();

    await page.getByRole('alert').filter({ hasText: NOTHING_SAVED }).waitFor();
    expect(await findName(page).inputValue()).toBe('Novo nome');
    expect(await findSave(page).getAttribute('aria-disabled')).toBeNull();
  });

  it.each([
    ['PROD-09', 'name', '', 'Informe o nome do arranjo.'],
    ['PROD-09', 'name', '   ', 'Informe o nome do arranjo.'],
    ['PROD-68', 'name', 'a'.repeat(81), 'Use até 80 caracteres.'],
    ['PROD-69', 'description', 'a'.repeat(1001), 'Use até 1.000 caracteres.'],
    ['PROD-10', 'price', '', 'Informe o preço. Exemplo: 189,00.'],
    ['PROD-10', 'price', '189.00', 'Use vírgula nos centavos. Exemplo: 189,00.'],
    ['PROD-10', 'price', '10.000,01', 'O preço máximo é R$ 10.000,00.'],
  ])('%s does not save and says how to fix the %s "%s"', async (_id, field, value, message) => {
    const page = await open();
    const control = { name: findName, description: findDescription, price: findPrice }[
      field as 'name'
    ](page);
    await control.fill(value);

    await findSave(page).click();

    await expect.poll(() => readDescription(control)).toContain(message);
    expect(await isFocused(control)).toBe(true);
    expect(api.received(PUT)).toEqual([]);
  });

  it('PROD-70 PROD-71 saves at the limits, with the name of another product', async () => {
    api.products.push(product('igual', 'a'.repeat(80)));
    const page = await open(NEW);
    await fill(page, 'a'.repeat(80), '10.000,00', 'b'.repeat(1000));

    await save(page);

    expect(readBodies(POST)[0]).toMatchObject({ priceCents: 1_000_000 });
    expect(api.products.filter(({ name }) => name === 'a'.repeat(80))).toHaveLength(2);
  });

  it('shows below the fields and above the form what the api refuses', async () => {
    const page = await open();
    api.answer(PUT, {
      status: 422,
      body: {
        code: 'VALIDATION_FAILED',
        fields: [
          { path: 'name', code: 'TOO_LONG' },
          { path: 'photoIds', code: 'INVALID_PHOTO' },
        ],
      },
    });

    await findSave(page).click();

    await expect.poll(() => readDescription(findName(page))).toContain('Use até 80 caracteres.');
    expect(await page.getByRole('main').getByRole('alert').innerText()).toContain(
      'Uma das fotos não foi aceita. Remova a foto e envie de novo.',
    );
    expect(await isFocused(findName(page))).toBe(true);
  });

  it('PROD-26 does not save while a photo is on the way, and says so', async () => {
    const page = await open(NEW);
    await fill(page, 'Girassóis', '10');
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer('PUT /storage/photo-1', { status: 200, after });
    await choose(page, 'a.jpg');

    const notice = page.getByText('Aguarde o envio das fotos para salvar.');
    await notice.waitFor();
    expect(await readDescription(findSave(page))).toContain('Aguarde o envio das fotos');
    await findSave(page).click({ force: true });
    await findPrice(page).press('Enter');
    await page.waitForTimeout(300);
    expect(api.received(POST)).toEqual([]);

    answer();
    await expect.poll(() => notice.count()).toBe(0);
    await save(page);
    expect(readBodies(POST)[0]?.photoIds).toEqual(['photo-1']);
  });

  it('PROD-26 saves without a photo that failed', async () => {
    const page = await open(NEW);
    await fill(page, 'Girassóis', '10');
    api.answer('PUT /storage/photo-1', { status: 500 });
    await choose(page, 'a.jpg');
    await page.getByRole('button', { name: 'Tentar de novo a.jpg' }).waitFor();

    await save(page);

    expect(readBodies(POST)[0]?.photoIds).toEqual([]);
  });

  it('PROD-15 PROD-76 saves the photos in the order they came, the new ones last', async () => {
    const page = await open();
    await page.getByRole('button', { name: 'Remover foto 2' }).click();
    await choose(page, 'a.jpg', 'b.jpg');
    await expect.poll(() => findPhotos(page).count()).toBe(5);

    await save(page);

    expect(readBodies(PUT)[0]?.photoIds).toEqual([
      'tulipas-photo-0',
      'tulipas-photo-2',
      'tulipas-photo-3',
      'photo-1',
      'photo-2',
    ]);
  });

  it('PROD-73 says that a new product without a photo needs one to be on sale', async () => {
    const page = await open(NEW);
    await fill(page, 'Girassóis', '10');

    await save(page);

    await page.getByText('Produto salvo. Ele precisa de uma foto para ficar à venda.').waitFor();
    expect((await readRow(page, 'Girassóis'))[3]).toBe('Desligado');
  });

  it('PROD-74 says that a product that lost the last photo needs one to come back', async () => {
    api.products = [product('tulipas', 'Tulipas')];
    const page = await open();
    await page.getByRole('button', { name: 'Remover foto 1' }).click();

    await save(page);

    await page.getByText('Produto salvo. Ele precisa de uma foto para voltar à venda.').waitFor();
    // Said once: going back to the list later does not repeat it.
    await page.getByRole('link', { name: 'Pedidos' }).click();
    await page.getByRole('heading', { level: 1, name: 'Pedidos' }).waitFor();
    await page.getByRole('link', { name: 'Produtos' }).click();
    await page.getByRole('table').waitFor();
    await page.waitForTimeout(300);
    expect(await page.getByText(/precisa de uma foto/).count()).toBe(0);
  });

  it('PROD-51 says that the product was archived, and offers the list', async () => {
    const page = await open();
    api.answer(PUT, { status: 409, body: { code: 'PRODUCT_ARCHIVED' } });

    await findSave(page).click();

    const alert = page.getByRole('alert').filter({ hasText: 'Este produto foi arquivado' });
    await alert.waitFor();
    await alert.getByRole('link', { name: 'Voltar à lista' }).click();
    await waitForList(page);
  });

  it('shows that a product that does not exist was not found', async () => {
    const page = await browser.openPage({ ...SIGNED_IN, path: `${LIST}/nenhum` });
    pages.push(page);

    await page.getByRole('heading', { name: 'Página não encontrada' }).waitFor();
    expect(await page.getByRole('complementary').count()).toBe(1);
  });

  it.each([NEW, EDIT])('PROD-41 denies the staff at %s, without asking the api', async (path) => {
    api.person = STAFF;
    const page = await browser.openPage({ ...SIGNED_IN, path });
    pages.push(page);

    await page.getByRole('heading', { name: /Só a dona ou o dono/ }).waitFor();
    expect(await page.getByRole('textbox').count()).toBe(0);
    expect(api.requests.filter(({ route }) => route.includes('/product'))).toEqual([]);
  });

  it('PROD-66 breaks a long name instead of widening the page', async () => {
    api.products = [product('tulipas', 'a'.repeat(80))];
    const page = await browser.openPage({ ...SIGNED_IN, path: EDIT, width: 320 });
    pages.push(page);
    await waitForForm(page);

    const isWider = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );

    expect(isWider).toBe(false);
  });

  it.each(['Salvar produto', 'Cancelar'])(
    'PROD-66 gives the focus to the title of the list after "%s"',
    async (name) => {
      const page = await open();

      await page.getByRole('button', { name }).click();
      await waitForList(page);
      await page.getByRole('table').waitFor();

      await expect
        .poll(() => isFocused(page.getByRole('heading', { level: 1, name: 'Produtos' })))
        .toBe(true);
    },
  );
});

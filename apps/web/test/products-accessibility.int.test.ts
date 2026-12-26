import { readFile } from 'node:fs/promises';
import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable, press, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, OWNER, SIGNED_IN, STAFF } from './fake-api';
import { product } from './fake-products';
import { readDescription, waitForForm } from './forms';

const TITLE = 'PROD-66 works from 320 to 960 px, with the keyboard and without axe violations';
const WIDTHS = [320, 640, 960];
// The longest name of a product, in one word, which is the hardest to fit.
const NAME = 'a'.repeat(80);

const LIST = '/painel/produtos';
const NEW = `${LIST}/novo`;
const EDIT = `${LIST}/longo`;
const GET_LIST = 'GET /api/v1/products?page=1&pageSize=20';
const FAILURE = { status: 500, body: { code: 'INTERNAL_ERROR' } };

const photo = await readFile(new URL('../src/app/componentes/photos/cravos.jpg', import.meta.url));
const jpg = (name: string) => ({ name, mimeType: 'image/jpeg', buffer: photo });

describe('the product pages, from 320 to 960 px', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.person = { ...OWNER, store: { ...OWNER.store!, name: NAME, ownerName: NAME } };
    api.products = [
      product('longo', NAME, { description: NAME }),
      product('tulipas', 'Tulipas'),
      product('sem', 'Sem foto', { photos: [], isAvailable: false }),
    ];
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(path: string, width = 960): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path, width });
    // Below the limit of the test, so that a failure says where it stopped.
    page.setDefaultTimeout(10_000);
    pages.push(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  async function openForm(path: string, width = 960): Promise<Page> {
    const page = await open(path, width);
    await waitForForm(page);
    return page;
  }

  const findButton = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name, exact: true });
  const findLink = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const findSearch = (page: Page) => findField(page, 'Buscar produto');
  const findSwitch = (page: Page, name: string) =>
    page.getByRole('switch', { name: `${name} à venda` });
  const findTitle = (page: Page) => page.getByRole('heading', { level: 1 });
  const findDialog = (page: Page) => page.getByRole('alertdialog');
  const findPicker = (page: Page) => findButton(page, /^Enviar fotos/);
  const choose = (page: Page, ...files: ReturnType<typeof jpg>[]) =>
    page.locator('input[type=file]').setInputFiles(files);
  const waitForList = (page: Page) => page.waitForURL((url) => url.pathname === LIST);

  /**
   * Marks the live regions that are in the page before they have a text. A screen reader only
   * announces for sure what enters a region that was already there.
   */
  function watchRegions(page: Page): Promise<void> {
    return page.evaluate(() => {
      const mark = () =>
        document
          .querySelectorAll('[aria-live], [role=status]')
          .forEach(
            (region) => region.textContent === '' && region.setAttribute('data-waiting', ''),
          );
      mark();
      new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
    });
  }

  /** The text enters a region that was waiting for it. */
  const expectAnnounced = (page: Page, text: string | RegExp) =>
    page.locator('[data-waiting]').getByText(text).waitFor({ state: 'attached', timeout: 5_000 });

  /** An error interrupts: `alert` is announced as soon as it enters the page. */
  const expectAlert = async (page: Page, text: string) =>
    page.getByRole('alert').filter({ hasText: text }).waitFor();

  it.each(WIDTHS)(`${TITLE}: the list at %i px`, async (width) => {
    api.products.push(...Array.from({ length: 20 }, (_, i) => product(`p${i}`, `Rosa ${i}`)));
    const page = await open(LIST, width);
    await expectUsable(page, 'with pages');

    api.answer('PUT /api/v1/products/tulipas/availability', FAILURE);
    await findSwitch(page, 'Tulipas').click();
    await expectAlert(page, 'A mudança em Tulipas não foi salva');
    await expectUsable(page, 'change refused');

    await findSearch(page).fill(NAME.slice(1) + 'z');
    await page.getByRole('heading', { level: 2 }).waitFor();
    await expectUsable(page, 'no results');

    api.products = [];
    await expectUsable(await open(LIST, width), 'empty');

    api.products = [product('longo', NAME)];
    api.person = { ...STAFF, store: { ...STAFF.store!, name: NAME, ownerName: NAME } };
    await expectUsable(await open(LIST, width), 'staff');
    await expectUsable(await open(NEW, width), 'access denied');
  });

  it.each(WIDTHS)(`${TITLE}: the list loading and failed at %i px`, async (width) => {
    const page = await open('/painel/pedidos', width);
    let answer = () => {};
    api.answer(GET_LIST, { ...FAILURE, after: new Promise<void>((r) => (answer = r)) });

    await findLink(page, 'Produtos').click();
    await page.getByText('Carregando os produtos').waitFor();
    await expectUsable(page, 'loading');
    answer();
    await findButton(page, 'Tentar de novo').waitFor();
    await expectUsable(page, 'failed to load');
  });

  it.each(WIDTHS)(`${TITLE}: a new product and its photos at %i px`, async (width) => {
    const page = await openForm(NEW, width);
    await expectUsable(page, 'new');

    await findButton(page, 'Salvar produto').click();
    await page.getByText('Informe o nome do arranjo.').waitFor();
    await expectUsable(page, 'errors in the fields');

    await choose(page, { ...jpg(`${NAME}.heic`), mimeType: '' });
    await expectAlert(page, 'não é JPG nem PNG');
    await expectUsable(page, 'photo refused');

    api.answer('PUT /storage/photo-1', FAILURE);
    await choose(page, jpg(`${NAME}.jpg`));
    await findButton(page, /^Tentar de novo/).waitFor();
    await expectUsable(page, 'photo that failed');

    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer('PUT /storage/photo-2', { status: 200, after });
    await choose(page, jpg(`${'b'.repeat(80)}.jpg`));
    await page.getByRole('progressbar').waitFor();
    await expectUsable(page, 'sending a photo');
    answer();
    await page.getByRole('progressbar').waitFor({ state: 'detached' });

    await findField(page, 'Nome').fill(NAME);
    await findField(page, 'Preço (R$)').fill('10');
    api.hold = new Promise<void>((resolve) => (answer = resolve));
    api.answer('POST /api/v1/products', FAILURE);
    await findButton(page, 'Salvar produto').click();
    await page.getByRole('button', { name: 'Salvando' }).waitFor();
    await expectUsable(page, 'saving');
    api.hold = undefined;
    answer();
    await expectAlert(page, 'Nada foi salvo');
    await expectUsable(page, 'failed to save');
  });

  it.each(WIDTHS)(`${TITLE}: editing and archiving at %i px`, async (width) => {
    const page = await openForm(EDIT, width);
    await expectUsable(page, 'edit');

    api.answer('PUT /api/v1/products/longo', { status: 409, body: { code: 'PRODUCT_ARCHIVED' } });
    await findButton(page, 'Salvar produto').click();
    await expectAlert(page, 'Este produto foi arquivado');
    await expectUsable(page, 'archived');

    api.answer('PUT /api/v1/products/longo/archive', FAILURE);
    await findButton(page, 'Arquivar produto').click();
    await expectUsable(page, 'archive dialog');
    await findDialog(page).getByRole('button', { name: 'Arquivar produto' }).click();
    await findDialog(page).getByRole('alert').waitFor();
    await expectUsable(page, 'archive dialog with an error');
  });

  it(`${TITLE}: searching, the switch and the pages with the keyboard`, async () => {
    api.products = Array.from({ length: 21 }, (_, i) => product(`p${i}`, `Rosa ${i}`));
    const page = await open(LIST, 320);

    await tabTo(page, findSearch(page));
    await watchRegions(page);
    await page.keyboard.type('girassol');
    await expectAnnounced(page, /^Nada encontrado para/);
    await press(page, findButton(page, 'Limpar busca'));
    await page.getByRole('table').waitFor();
    await expectFocusOn(page, findSearch(page));

    await page.keyboard.type('Rosa 2');
    await expectAnnounced(page, '2 arranjos encontrados');
    for (let i = 0; i < 'Rosa 2'.length; i += 1) await page.keyboard.press('Backspace');
    await expect.poll(() => page.getByRole('row').count()).toBe(21);

    await tabTo(page, findSwitch(page, 'Rosa 0'));
    await page.keyboard.press('Space');
    await page.getByText('21 arranjos, 20 à venda').waitFor();
    await expectFocusOn(page, findSwitch(page, 'Rosa 0'));

    const next = findButton(page, 'Próxima página');
    await tabTo(page, next, 80);
    await page.keyboard.press('Enter');
    await expect.poll(() => page.getByRole('row').count()).toBe(2);
    await expectFocusOn(page, next);
  });

  it(`${TITLE}: a product archived while in the list, with the keyboard`, async () => {
    const page = await open(LIST, 640);
    const route = 'PUT /api/v1/products/tulipas/availability';
    api.answer(route, { status: 409, body: { code: 'PRODUCT_ARCHIVED' } });
    api.products = api.products.filter(({ id }) => id !== 'tulipas');

    await press(page, findSwitch(page, 'Tulipas'));

    await findSwitch(page, 'Tulipas').waitFor({ state: 'detached' });
    await expectFocusOn(page, findTitle(page));
  });

  it(`${TITLE}: editing the photos and saving with the keyboard`, async () => {
    const page = await open(LIST, 320);
    await press(page, findLink(page, 'Editar Tulipas'));
    await waitForForm(page);
    await watchRegions(page);

    await press(page, findButton(page, 'Remover foto 1'));
    await expectFocusOn(page, findPicker(page));

    api.answer('PUT /storage/photo-1', FAILURE);
    const opening = page.waitForEvent('filechooser');
    // The browser starts to watch for the chooser only after a round trip.
    await page.evaluate(() => 0);
    await page.keyboard.press('Enter');
    const chooser = await opening;
    await chooser.setFiles(jpg('rosas.jpg'));
    await expectAnnounced(page, /^rosas\.jpg não foi enviada/);
    await press(page, findButton(page, /^Tentar de novo/));
    await page.getByRole('img').waitFor();
    await expectFocusOn(page, findPicker(page));

    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer('PUT /storage/photo-3', { status: 200, after });
    await chooser.setFiles(jpg('lirios.jpg'));
    await expectAnnounced(page, 'Aguarde o envio das fotos para salvar.');
    answer();
    // Not the progress bar, which is also not there while the photo is being prepared.
    await page
      .getByText('Aguarde o envio das fotos para salvar.')
      .waitFor({ state: 'detached', timeout: 10_000 });

    await press(page, findButton(page, 'Salvar produto'));
    await waitForList(page);
    await page.getByRole('table').waitFor();
    await expectFocusOn(page, findTitle(page));
  });

  it(`${TITLE}: a new product without a photo, with the keyboard`, async () => {
    const page = await open(LIST, 640);
    await press(page, findLink(page, 'Novo produto'));
    await waitForForm(page);
    await press(page, findButton(page, 'Cancelar'));
    await waitForList(page);
    await page.getByRole('table').waitFor();
    await expectFocusOn(page, findTitle(page));

    await press(page, findLink(page, 'Novo produto'));
    await waitForForm(page);
    await press(page, findButton(page, 'Salvar produto'));
    // The field with the first error has the focus, and reads it.
    await expectFocusOn(page, findField(page, 'Nome'));
    expect(await readDescription(findField(page, 'Nome'))).toContain('Informe o nome do arranjo.');

    await page.keyboard.type('Girassóis');
    await tabTo(page, findField(page, 'Preço (R$)'));
    await page.keyboard.type('10');
    await watchRegions(page);
    await page.keyboard.press('Enter');
    await waitForList(page);
    await expectAnnounced(page, /precisa de uma foto/);
    await expectFocusOn(page, findTitle(page));
  });

  it(`${TITLE}: archiving with the keyboard`, async () => {
    const page = await openForm(EDIT, 320);
    const opener = findButton(page, 'Arquivar produto').first();

    await press(page, opener);
    await findDialog(page).waitFor();
    await expectFocusOn(page, findButton(page, 'Manter produto'));
    await page.keyboard.press('Escape');
    await expectFocusOn(page, opener);

    await page.keyboard.press('Enter');
    await findDialog(page).waitFor();
    await press(page, findDialog(page).getByRole('button', { name: 'Arquivar produto' }));
    await waitForList(page);
    await page.getByRole('table').waitFor();
    await expectFocusOn(page, findTitle(page));
  });
});

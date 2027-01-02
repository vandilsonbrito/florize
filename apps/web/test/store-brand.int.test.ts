import { readFile } from 'node:fs/promises';
import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { isFocused, readDescription } from './forms';

const PATH = '/painel/configuracoes';
const PUT_SETTINGS = 'PUT /api/v1/store/settings';

const AUTHORIZE = 'POST /api/v1/product-photos';
const MB_10 = 10 * 1024 * 1024;

const picture = await readFile(
  new URL('../src/app/componentes/photos/cravos.jpg', import.meta.url),
);
const file = (name: string, buffer: Buffer = picture) => ({
  name,
  mimeType: 'image/jpeg',
  buffer,
});
// What comes after the end of a JPG does not change the picture.
const sized = (name: string, size: number) =>
  file(name, Buffer.concat([picture, Buffer.alloc(size - picture.length)]));

const NO_LOGO = 'Sem logo, a vitrine mostra o nome da loja.';

const COLOURS = [
  ['Rosa', 'rgb(168, 63, 101)'],
  ['Vinho', 'rgb(122, 31, 61)'],
  ['Terracota', 'rgb(168, 72, 43)'],
  ['Mostarda', 'rgb(133, 88, 0)'],
  ['Folha', 'rgb(31, 107, 74)'],
  ['Azul', 'rgb(43, 92, 138)'],
  ['Lavanda', 'rgb(107, 76, 154)'],
  ['Grafite', 'rgb(53, 52, 60)'],
] as const;

describe('the brand of the store in the settings', () => {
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

  async function open(): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path: PATH });
    pages.push(page);
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findCard = (page: Page) =>
    page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Aparência da vitrine' }) });
  const findColours = (page: Page) => findCard(page).getByRole('group', { name: 'Cor da loja' });
  const findColour = (page: Page, name: string) =>
    findColours(page).getByRole('radio', { name, exact: true });
  const chooseColour = (page: Page, name: string) =>
    findColours(page).getByText(name, { exact: true }).click();
  const readColour = (page: Page) =>
    findColours(page).locator('input:checked').getAttribute('value');
  const save = (page: Page) => page.getByRole('button', { name: 'Salvar alterações' }).click();
  const readSent = () =>
    api.received(PUT_SETTINGS).map(({ body }) => JSON.parse(body) as Record<string, unknown>);

  it('MARC-15 names each of the 8 colours beside its sample', async () => {
    const page = await open();

    expect(await findColours(page).locator('label').allInnerTexts()).toEqual(
      COLOURS.map(([name]) => name),
    );
    const samples = await findColours(page)
      .locator('label [data-brand]')
      .evaluateAll((all) => all.map((sample) => getComputedStyle(sample).backgroundColor));
    expect(samples).toEqual(COLOURS.map(([, colour]) => colour));
    expect(await findCard(page).innerText()).toContain(
      'Vale para botões, links e fundos claros da vitrine.',
    );
  });

  it('MARC-04 marks the saved colour', async () => {
    api.settings = { ...api.settings, brandColor: 'blue' };

    const page = await open();

    expect(await findColour(page, 'Azul').isChecked()).toBe(true);
    expect(await findColours(page).locator('input:checked').count()).toBe(1);
  });

  it('MARC-15 changes the colour with the arrows, showing where the focus is', async () => {
    const page = await open();
    await findColour(page, 'Rosa').focus();

    await page.keyboard.press('ArrowRight');

    expect(await findColour(page, 'Vinho').isChecked()).toBe(true);
    expect(await isFocused(findColour(page, 'Vinho'))).toBe(true);
    const outline = await findColours(page)
      .locator('label')
      .nth(1)
      .evaluate((label) => getComputedStyle(label).outlineStyle);
    expect(outline).toBe('solid');
    await page.keyboard.press('ArrowLeft');
    expect(await findColour(page, 'Rosa').isChecked()).toBe(true);
  });

  it('MARC-04 MARC-05 sends the colour only with the rest of the settings', async () => {
    const page = await open();

    await chooseColour(page, 'Folha');

    expect(await findColour(page, 'Folha').isChecked()).toBe(true);
    expect(api.received(PUT_SETTINGS)).toHaveLength(0);
    await save(page);
    await page.getByText('Alterações salvas.').waitFor();
    expect(readSent().map(({ brandColor, name }) => ({ brandColor, name }))).toEqual([
      { brandColor: 'leaf', name: 'Casa Jacinta' },
    ]);
    expect(await findColour(page, 'Folha').isChecked()).toBe(true);
  });

  it('MARC-05 keeps the colour chosen while the settings were being saved', async () => {
    const page = await open();
    await chooseColour(page, 'Folha');
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));

    await save(page);
    await page.getByRole('button', { name: 'Salvando' }).waitFor();
    await chooseColour(page, 'Azul');
    answer();

    await page.getByText('Alterações salvas.').waitFor();
    await page.waitForLoadState('networkidle');
    expect(await readColour(page)).toBe('blue');
    expect(readSent().map(({ brandColor }) => brandColor)).toEqual(['leaf']);
  });

  it('MARC-12 shows in the card that the api refused the colour', async () => {
    const page = await open();
    await chooseColour(page, 'Azul');
    api.answer(PUT_SETTINGS, {
      status: 422,
      body: { code: 'VALIDATION_FAILED', fields: [{ path: 'brandColor', code: 'INVALID_COLOR' }] },
    });

    await save(page);

    const message = 'Escolha uma das cores da lista.';
    await findCard(page).getByText(message).waitFor();
    expect(await readDescription(findColours(page))).toContain(message);
    expect(await isFocused(findColour(page, 'Azul'))).toBe(true);
    expect(await findColour(page, 'Azul').getAttribute('aria-invalid')).toBe('true');
    expect(await page.getByText('Confira os dados e tente de novo.').count()).toBe(0);
  });

  /** A store that already has a logo. */
  function giveLogo(): void {
    api.settings = { ...api.settings, logoPhotoId: 'saved', logoUrl: `${api.url}/storage/saved` };
  }

  const findLogo = (page: Page) => findCard(page).getByRole('img', { name: 'Logo da loja' });
  const readSource = (page: Page) => findLogo(page).getAttribute('src');
  const choose = (page: Page, chosen: ReturnType<typeof file>) =>
    findCard(page).locator('input[type="file"]').setInputFiles(chosen);
  const findButton = (page: Page, name: string) =>
    findCard(page).getByRole('button', { name, exact: true });
  const readSentLogo = () => readSent().map(({ logoPhotoId }) => logoPhotoId);

  async function waitForSaved(page: Page): Promise<void> {
    await page.getByText('Alterações salvas.').waitFor();
  }

  /** Until it is released, the api keeps every answer. */
  function holdApi(): () => void {
    let release = () => {};
    api.hold = new Promise<void>((resolve) => (release = resolve));
    return () => {
      api.hold = undefined;
      release();
    };
  }

  it('MARC-02 says what the store shows without a logo', async () => {
    const page = await open();

    expect(await findCard(page).getByText(NO_LOGO).isVisible()).toBe(true);
    expect(await findButton(page, 'Enviar logo').isVisible()).toBe(true);
    expect(await findButton(page, 'Remover').count()).toBe(0);
    expect(await findLogo(page).count()).toBe(0);
    expect(await findCard(page).innerText()).toContain(
      'JPG ou PNG, até 10 MB. Prefira fundo transparente ou branco.',
    );
  });

  it('MARC-05 keeps the saved logo when saving the other settings', async () => {
    giveLogo();
    const page = await open();

    expect(await readSource(page)).toBe(`${api.url}/storage/saved`);
    expect(await findButton(page, 'Trocar logo').isVisible()).toBe(true);
    await save(page);

    await waitForSaved(page);
    expect(readSentLogo()).toEqual(['saved']);
  });

  it('MARC-03 MARC-05 shows the chosen logo, and saves it only with the settings', async () => {
    const page = await open();
    const chooser = page.waitForEvent('filechooser');

    await findButton(page, 'Enviar logo').click();
    await (await chooser).setFiles(file('jacinta.jpg'));

    await findLogo(page).waitFor();
    expect(await readSource(page)).toMatch(/^blob:/);
    await findLogo(page).evaluate((image: HTMLImageElement) => image.decode());
    expect(api.received(AUTHORIZE)).toHaveLength(1);
    expect(api.received(PUT_SETTINGS)).toHaveLength(0);
    await save(page);
    await waitForSaved(page);
    expect(readSentLogo()).toEqual(['photo-1']);
    expect(await findLogo(page).isVisible()).toBe(true);
  });

  it('MARC-06 removes the logo when the settings are saved', async () => {
    giveLogo();
    const page = await open();

    await findButton(page, 'Remover').click();

    expect(await findCard(page).getByText(NO_LOGO).isVisible()).toBe(true);
    expect(await isFocused(findButton(page, 'Enviar logo'))).toBe(true);
    expect(api.received(PUT_SETTINGS)).toHaveLength(0);
    await save(page);
    await waitForSaved(page);
    expect(readSentLogo()).toEqual([null]);
    expect(await findLogo(page).count()).toBe(0);
  });

  it.each([
    ['MARC-08', 'logo.png', file('logo.png', Buffer.from('not a picture')), 'não é JPG nem PNG'],
    ['MARC-08', 'quebrada.jpg', file('quebrada.jpg', picture.subarray(0, 20)), 'não é JPG nem PNG'],
    ['MARC-09', 'grande.jpg', sized('grande.jpg', MB_10 + 1), 'passa de 10 MB'],
  ])('%s refuses %s and keeps the logo', async (_, name, chosen, reason) => {
    giveLogo();
    const page = await open();

    await choose(page, chosen);

    await findCard(page)
      .getByRole('alert')
      .getByText(`${name} ${reason}`, { exact: true })
      .waitFor();
    expect(await readSource(page)).toBe(`${api.url}/storage/saved`);
    expect(api.received(AUTHORIZE)).toHaveLength(0);
  });

  it('MARC-09 takes a file of exactly 10 MB', async () => {
    const page = await open();

    await choose(page, sized('grande.jpg', MB_10));

    await findLogo(page).waitFor();
    expect(await findCard(page).getByRole('alert').count()).toBe(0);
  });

  it('MARC-08 takes a picture by what is inside, whatever its name', async () => {
    const page = await open();

    await choose(page, { name: 'logo.txt', mimeType: 'text/plain', buffer: picture });

    await findLogo(page).waitFor();
    expect(await findCard(page).getByRole('alert').count()).toBe(0);
  });

  it.each([
    ['the api', AUTHORIZE],
    ['the storage', 'PUT /storage/photo-1-small'],
  ])('MARC-10 keeps the logo when %s fails, and takes the file again', async (_, route) => {
    giveLogo();
    const page = await open();
    api.answer(route, { status: 500, body: { code: 'INTERNAL_ERROR' } });

    await choose(page, file('jacinta.jpg'));

    const message = 'Não foi possível enviar jacinta.jpg. Escolha o arquivo de novo.';
    await findCard(page).getByRole('alert').getByText(message, { exact: true }).waitFor();
    expect(await readSource(page)).toBe(`${api.url}/storage/saved`);
    api.followContractOn(route);
    await choose(page, file('jacinta.jpg'));
    await expect.poll(() => readSource(page)).toMatch(/^blob:/);
    expect(await findCard(page).getByRole('alert').count()).toBe(0);
  });

  it('MARC-11 says that the logo is being sent, and does not save meanwhile', async () => {
    const page = await open();
    const release = holdApi();

    await choose(page, file('jacinta.jpg'));

    await findCard(page).getByRole('status').getByText('Enviando a logo…').waitFor();
    const button = page.getByRole('button', { name: 'Salvar alterações' });
    expect(await button.getAttribute('aria-disabled')).toBe('true');
    expect(await findButton(page, 'Enviar logo').getAttribute('aria-disabled')).toBe('true');
    await button.click({ force: true });
    await page.getByLabel('Nome da loja', { exact: true }).press('Enter');
    release();
    await findLogo(page).waitFor();
    expect(api.received(PUT_SETTINGS)).toHaveLength(0);
    expect(await findCard(page).getByText('Enviando a logo…').count()).toBe(0);
    await save(page);
    await waitForSaved(page);
    expect(readSentLogo()).toEqual(['photo-1']);
  });

  it('MARC-05 keeps the logo removed while the settings were being saved', async () => {
    giveLogo();
    const page = await open();
    const release = holdApi();

    await save(page);
    await page.getByRole('button', { name: 'Salvando' }).waitFor();
    await findButton(page, 'Remover').click();
    release();

    await waitForSaved(page);
    await page.waitForLoadState('networkidle');
    expect(await findLogo(page).count()).toBe(0);
    await save(page);
    await expect.poll(readSentLogo).toEqual(['saved', null]);
  });

  it('MARC-05 keeps the logo sent while the settings were being saved', async () => {
    const page = await open();
    let release = () => {};
    const after = new Promise<void>((resolve) => (release = resolve));
    api.answer(PUT_SETTINGS, { status: 200, body: api.settings, after });

    await save(page);
    await page.getByRole('button', { name: 'Salvando' }).waitFor();
    await choose(page, file('jacinta.jpg'));
    await findLogo(page).waitFor();
    release();

    await waitForSaved(page);
    await page.waitForLoadState('networkidle');
    expect(await readSource(page)).toMatch(/^blob:/);
    api.followContractOn(PUT_SETTINGS);
    await save(page);
    await expect.poll(readSentLogo).toEqual([null, 'photo-1']);
  });

  it('MARC-13 shows in the card that the api refused the logo', async () => {
    const page = await open();
    await choose(page, file('jacinta.jpg'));
    await findLogo(page).waitFor();
    api.answer(PUT_SETTINGS, {
      status: 422,
      body: { code: 'VALIDATION_FAILED', fields: [{ path: 'logoPhotoId', code: 'INVALID_PHOTO' }] },
    });

    await save(page);

    const message = 'A logo não foi aceita. Envie o arquivo de novo.';
    await findCard(page).getByRole('alert').getByText(message).waitFor();
    expect(await isFocused(findButton(page, 'Trocar logo'))).toBe(true);
    expect(await page.getByText('Confira os dados e tente de novo.').count()).toBe(0);
  });

  const findSlug = (page: Page) => page.getByLabel('Endereço da loja online', { exact: true });
  const linkTo = (slug: string) => `Seu link: ${browser.url}/loja/${slug}`;
  const copy = (page: Page) => page.getByRole('button', { name: 'Copiar link' }).click();

  it('MARC-18 shows below the address the whole link of the saved store', async () => {
    const page = await open();

    const link = page.getByText(linkTo('casa-jacinta'), { exact: true });
    await link.waitFor();
    const [field, shown] = [await findSlug(page).boundingBox(), await link.boundingBox()];
    expect(shown!.y).toBeGreaterThan(field!.y + field!.height);
    await findSlug(page).fill('outro-endereco');
    expect(await link.isVisible()).toBe(true);
  });

  it('MARC-18 draws the link with the domain of the browser without a hydration error', async () => {
    const page = await open();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText(linkTo('casa-jacinta'), { exact: true }).waitFor();

    expect(errors).toEqual([]);
  });

  it('MARC-19 copies the link and says so', async () => {
    const page = await open();
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);

    await copy(page);

    await page.getByRole('status').getByText('Link copiado', { exact: true }).waitFor();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${browser.url}/loja/casa-jacinta`,
    );
    expect(api.received(PUT_SETTINGS)).toHaveLength(0);
  });

  it('MARC-20 asks to copy by hand when the browser does not allow it', async () => {
    const page = await open();
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('not allowed'));
    });

    await copy(page);

    const message = 'Não foi possível copiar. Selecione o link e copie.';
    await page.getByRole('status').getByText(message, { exact: true }).waitFor();
    expect(await page.getByText('Link copiado').count()).toBe(0);
  });

  it('MARC-21 shows the new link after saving, without loading the page again', async () => {
    const page = await open();
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await findSlug(page).fill('jacinta-flores');

    await save(page);
    await page.getByRole('button', { name: 'Trocar endereço' }).click();

    await page.getByText(linkTo('jacinta-flores'), { exact: true }).waitFor();
    expect(await page.getByText(linkTo('casa-jacinta'), { exact: true }).count()).toBe(0);
    expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
  });

  it.each([320, 390, 1280])(
    'MARC-77 MARC-78 fits in %i px, with a logo, without axe violations',
    async (width) => {
      giveLogo();
      api.answer('GET /storage/saved', {
        status: 200,
        headers: { 'Content-Type': 'image/svg+xml' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="100"></svg>',
      });
      const page = await open();
      await page.setViewportSize({ width, height: 800 });

      await expectUsable(page, `settings at ${width} px`);
    },
  );

  it('MARC-15 reaches the logo, the link and the colours with the keyboard', async () => {
    giveLogo();
    const page = await open();

    await tabTo(page, page.getByRole('button', { name: 'Copiar link' }));
    await tabTo(page, findButton(page, 'Trocar logo'));
    await tabTo(page, findButton(page, 'Remover'));
    await page.keyboard.press('Tab');
    await expect.poll(() => isFocused(findColour(page, 'Rosa'))).toBe(true);
  });

  const findStoreLink = (page: Page) =>
    page.getByRole('complementary').getByRole('link', { name: 'Ver minha loja' });

  function publishStore(): void {
    api.settings = { ...api.settings, isPublished: true };
  }

  it.each([
    ['owner', PATH],
    ['staff', '/painel/pedidos'],
  ])('MARC-22 MARC-23 opens the published store in another tab, for the %s', async (role, path) => {
    publishStore();
    if (role === 'staff') api.person = STAFF;
    const page = await browser.openPage({ ...SIGNED_IN, path });
    pages.push(page);
    const opened = page.context().waitForEvent('page');

    await findStoreLink(page).click();

    const store = await opened;
    await store.waitForURL(`${browser.url}/loja/casa-jacinta`);
    expect(page.url()).toBe(`${browser.url}${path}`);
  });

  it('MARC-24 does not offer a store that is not published', async () => {
    const page = await open();

    expect(await findStoreLink(page).count()).toBe(0);
  });

  it('MARC-25 shows and hides the store as it is published and unpublished', async () => {
    const page = await open();
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));

    await page.getByRole('button', { name: 'Publicar loja', exact: true }).click();
    await findStoreLink(page).waitFor();
    await page.getByRole('button', { name: 'Despublicar loja' }).click();
    await findStoreLink(page).waitFor({ state: 'detached' });

    expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
  });

  it.each([320, 390, 1280])(
    'MARC-78 offers the store in a menu that fits in %i px',
    async (width) => {
      publishStore();
      const page = await open();
      await page.setViewportSize({ width, height: 800 });

      await expectUsable(page, `menu with the store at ${width} px`);
      await tabTo(page, findStoreLink(page));
    },
  );
});

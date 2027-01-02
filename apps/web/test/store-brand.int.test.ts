import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { isFocused, readDescription } from './forms';

const PATH = '/painel/configuracoes';
const PUT_SETTINGS = 'PUT /api/v1/store/settings';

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
});

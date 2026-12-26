import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { windowOn } from './fake-schedule';
import { readDescription } from './forms';

const PATH = '/painel/agenda';
const GET_WEEK = 'GET /api/v1/store/schedule';

describe('the week of the schedule', () => {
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

  const findGrid = (page: Page) => page.getByRole('region', { name: 'Vagas por semana' });
  const findCapacity = (page: Page, day: string, time: string) =>
    findGrid(page).getByRole('textbox', { name: `Vagas, ${day}, ${time}`, exact: true });
  const findLeadTime = (page: Page) => page.getByLabel('O cliente pode comprar até');
  const findTab = (page: Page, name: string) => page.getByRole('tab', { name });

  /** The text of each cell, with the number of a field where there is one. */
  const readGrid = (page: Page) =>
    findGrid(page)
      .locator('tr')
      .evaluateAll((rows) =>
        (rows as HTMLTableRowElement[]).map((row) =>
          [...row.cells]
            .slice(0, 8)
            .map((cell) => cell.querySelector('input')?.value ?? cell.innerText),
        ),
      );

  it('AGEN-01 opens from the menu on the standard week, with the grid and the lead time', async () => {
    const page = await open('/painel/pedidos');

    await page.getByRole('link', { name: 'Agenda' }).click();

    await findGrid(page).waitFor();
    const main = page.getByRole('main');
    expect(await main.getByRole('heading', { level: 1 }).innerText()).toBe('Agenda');
    expect(await main.innerText()).toContain('Quantos arranjos a equipe prepara em cada horário');
    expect(await findTab(page, 'Semana padrão').getAttribute('aria-selected')).toBe('true');
    expect(await main.getByRole('heading', { level: 2 }).allInnerTexts()).toEqual([
      'Vagas por semana',
      'Antecedência mínima',
    ]);
    expect(await findLeadTime(page).isVisible()).toBe(true);
    await expectUsable(page, 'week');
  });

  it('AGEN-03 shows one row for each time, with "Fechado" where the time does not exist', async () => {
    const page = await open();

    expect(await readGrid(page)).toEqual([
      ['Horário', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.', 'dom.'],
      ['8h às 10h', 'Fechado', '6', '6', '6', '6', '6', '6'],
      ['10h às 12h', 'Fechado', '10', '10', '10', '10', '10', '10'],
      ['14h às 16h', 'Fechado', '8', '8', '8', '8', '8', 'Fechado'],
      ['16h às 18h', 'Fechado', '4', '4', '4', '4', '4', 'Fechado'],
    ]);
  });

  it('AGEN-04 shows no number of reservations', async () => {
    const page = await open();

    expect(await findGrid(page).innerText()).not.toContain('reserv');
  });

  it('AGEN-14 says that the week is empty', async () => {
    api.schedule.windows = [];

    const page = await open();

    await page.getByRole('heading', { name: 'A semana ainda não tem horários' }).waitFor();
    expect(await page.getByRole('table').count()).toBe(0);
  });

  it('AGEN-48 offers the three lead times', async () => {
    const page = await open();

    expect(await findLeadTime(page).locator('option').allInnerTexts()).toEqual([
      '2 horas antes do horário',
      '4 horas antes do horário',
      '1 dia antes',
    ]);
  });

  it.each([
    [2, '2 horas antes do horário'],
    [24, '1 dia antes'],
  ])('AGEN-49 shows the lead time of the store: %i hours', async (hours, text) => {
    api.schedule.minLeadHours = hours;

    const page = await open();

    expect(await findLeadTime(page).locator('option:checked').innerText()).toBe(text);
  });

  it('AGEN-71 says what happens after the lead time', async () => {
    const page = await open();

    expect(await readDescription(findLeadTime(page))).toBe(
      'Depois disso, o horário aparece como encerrado na vitrine.',
    );
  });

  it('AGEN-02 keeps what was typed when the tab changes, with the mouse and the arrows', async () => {
    const page = await open();
    const capacity = findCapacity(page, 'sexta', '10h às 12h');
    await capacity.fill('7');

    await findTab(page, 'Por data').click();
    await capacity.waitFor({ state: 'detached' });
    await findTab(page, 'Semana padrão').click();
    expect(await capacity.inputValue()).toBe('7');

    await findTab(page, 'Semana padrão').press('ArrowRight');
    await capacity.waitFor({ state: 'detached' });
    expect(await findTab(page, 'Por data').getAttribute('aria-selected')).toBe('true');
    await page.keyboard.press('ArrowLeft');
    expect(await capacity.inputValue()).toBe('7');
  });

  it('AGEN-61 shows the loading component, and no empty week', async () => {
    const page = await open('/painel/pedidos');
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(GET_WEEK, { status: 200, body: api.schedule, after });

    await page.getByRole('link', { name: 'Agenda' }).click();

    await page.getByRole('status').getByText('Carregando a agenda').waitFor();
    expect(await page.getByRole('table').count()).toBe(0);
    expect(await page.getByText('A semana ainda não tem horários').count()).toBe(0);
    answer();
    await findGrid(page).waitFor();
    expect(await page.getByText('Carregando a agenda').count()).toBe(0);
  });

  it('AGEN-62 says that the agenda did not load, and tries again', async () => {
    api.answer(GET_WEEK, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await open();

    await page.getByRole('heading', { name: 'Não foi possível carregar a agenda' }).waitFor();
    expect(await page.getByRole('table').count()).toBe(0);
    expect(await page.getByText('A semana ainda não tem horários').count()).toBe(0);
    api.followContractOn(GET_WEEK);
    await page.getByRole('button', { name: 'Tentar de novo' }).click();

    await findGrid(page).waitFor();
  });

  it('AGEN-63 scrolls only the grid in a narrow window', async () => {
    api.schedule.windows = windowOn([2, 3, 4, 5, 6, 0], '08:00', '10:00', 6);
    const page = await open(PATH, 390);

    await findGrid(page).evaluate((grid) => grid.scrollTo({ left: 1000 }));
    const scrolled = await findGrid(page).evaluate((grid) => [
      grid.scrollLeft > 0,
      grid.scrollWidth > grid.clientWidth,
      document.documentElement.scrollWidth,
    ]);

    expect(scrolled).toEqual([true, true, 390]);
    // No word of the grid breaks in the middle: a day and "Fechado" stay in one line.
    for (const text of ['seg.', 'Fechado']) {
      const lines = await findGrid(page)
        .getByText(text, { exact: true })
        .first()
        .evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getClientRects().length;
        });
      expect({ text, lines }).toEqual({ text, lines: 1 });
    }
    await expectUsable(page, 'week at 390 px');
  });
});

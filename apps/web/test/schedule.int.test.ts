import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { windowOn } from './fake-schedule';
import { isFocused, readDescription } from './forms';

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

    await page.getByRole('link', { name: 'Agenda', exact: true }).click();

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

    await page.getByRole('link', { name: 'Agenda', exact: true }).click();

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

  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const findForm = (page: Page, name: string) => page.getByRole('form', { name });
  const findDay = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const readRow = async (page: Page, time: string) =>
    (await readGrid(page)).find(([label]) => label === time)?.slice(1);
  const readTimes = async (page: Page) => (await readGrid(page)).slice(1).map(([time]) => time);

  async function fillTime(page: Page, startsAt: string, endsAt: string, capacity: string) {
    await findField(page, 'Início').fill(startsAt);
    await findField(page, 'Fim').fill(endsAt);
    await findField(page, 'Vagas').fill(capacity);
  }

  it('AGEN-67 asks for start, end, days and vacancies of a new time', async () => {
    const page = await open();

    await findButton(page, 'Novo horário').click();

    const form = findForm(page, 'Novo horário');
    await form.waitFor();
    expect(await findField(page, 'Início').getAttribute('type')).toBe('time');
    expect(await findField(page, 'Fim').getAttribute('type')).toBe('time');
    expect(await findField(page, 'Vagas').inputValue()).toBe('');
    expect(await form.getByRole('checkbox').count()).toBe(7);
    expect(await isFocused(findField(page, 'Início'))).toBe(true);
    await expectUsable(page, 'new time');
  });

  it('AGEN-05 adds the new time to the grid on each chosen day', async () => {
    const page = await open();
    await findButton(page, 'Novo horário').click();
    await fillTime(page, '18:00', '20:00', '3');
    await findDay(page, 'segunda').check();
    await findDay(page, 'sábado').check();

    await findButton(page, 'Adicionar à grade').click();

    expect(await readRow(page, '18h às 20h')).toEqual([
      '3',
      'Fechado',
      'Fechado',
      'Fechado',
      'Fechado',
      '3',
      'Fechado',
    ]);
    expect(await findForm(page, 'Novo horário').count()).toBe(0);
    expect(await isFocused(findButton(page, 'Novo horário'))).toBe(true);
  });

  it('AGEN-91 accepts any hour and minute', async () => {
    const page = await open();
    await findButton(page, 'Novo horário').click();
    await fillTime(page, '08:30', '10:15', '3');
    await findDay(page, 'segunda').check();

    await findButton(page, 'Adicionar à grade').click();

    expect(await readTimes(page)).toContain('8h30 às 10h15');
  });

  it('AGEN-14 offers the first time of an empty week', async () => {
    api.schedule.windows = [];
    const page = await open();

    await findButton(page, 'Novo horário').click();
    await fillTime(page, '08:00', '10:00', '6');
    await findDay(page, 'terça').check();
    await findButton(page, 'Adicionar à grade').click();

    expect(await readTimes(page)).toEqual(['8h às 10h']);
  });

  it.each([
    ['AGEN-12', '10:00', '09:00', 'O fim precisa ser depois do início.'],
    ['AGEN-89', '22:00', '00:00', 'O fim não pode ser 00:00. Use até 23:59.'],
  ])('%s shows the error on the end: %s to %s', async (_, startsAt, endsAt, message) => {
    const page = await open();
    await findButton(page, 'Novo horário').click();
    await fillTime(page, startsAt, endsAt, '3');
    await findDay(page, 'segunda').check();

    await findButton(page, 'Adicionar à grade').click();

    const end = findField(page, 'Fim');
    expect(await end.getAttribute('aria-invalid')).toBe('true');
    expect(await readDescription(end)).toBe(message);
    expect(await isFocused(end)).toBe(true);
    expect(await readTimes(page)).toHaveLength(4);
  });

  it('AGEN-70 refuses a time without any day, on the field of the days', async () => {
    const page = await open();
    await findButton(page, 'Novo horário').click();
    await fillTime(page, '18:00', '20:00', '3');

    await findButton(page, 'Adicionar à grade').click();

    const days = page.getByRole('group', { name: 'Dias da semana' });
    expect(await readDescription(days)).toBe('Escolha ao menos um dia.');
    expect(await isFocused(findDay(page, 'segunda'))).toBe(true);
    expect(await readTimes(page)).toHaveLength(4);
    await expectUsable(page, 'new time without a day');
  });

  it('AGEN-69 edits a time starting from its values', async () => {
    const page = await open();

    await findButton(page, 'Editar 14h às 16h').click();

    expect(await findField(page, 'Início').inputValue()).toBe('14:00');
    expect(await findField(page, 'Fim').inputValue()).toBe('16:00');
    expect(await findField(page, 'Vagas').inputValue()).toBe('8');
    const checked = await findForm(page, 'Editar 14h às 16h').getByRole('checkbox', {
      checked: true,
    });
    expect(await checked.count()).toBe(5);
    await fillTime(page, '13:00', '15:00', '5');
    await findDay(page, 'sábado').uncheck();
    await findButton(page, 'Salvar horário').click();

    expect(await readRow(page, '13h às 15h')).toEqual([
      'Fechado',
      '5',
      '5',
      '5',
      '5',
      'Fechado',
      'Fechado',
    ]);
    expect(await readTimes(page)).not.toContain('14h às 16h');
  });

  it.each([
    ['Novo horário', 'Novo horário'],
    ['Editar 8h às 10h', 'Editar 8h às 10h'],
    ['Remover 8h às 10h', 'Remover 8h às 10h'],
  ])('AGEN-68 leaves the grid as it was when giving up: %s', async (button, form) => {
    const page = await open();
    const before = await readGrid(page);
    await findButton(page, button).click();
    await findDay(page, 'terça').click();

    await findForm(page, form).getByRole('button', { name: 'Desistir' }).click();

    expect(await findForm(page, form).count()).toBe(0);
    expect(await readGrid(page)).toEqual(before);
    expect(await isFocused(findButton(page, button))).toBe(true);
  });

  it('AGEN-07 takes a time out of one day of the week', async () => {
    const page = await open();
    await findButton(page, 'Remover 8h às 10h').click();
    const form = findForm(page, 'Remover 8h às 10h');
    expect(await form.getByRole('checkbox', { checked: true }).count()).toBe(6);
    for (const day of ['quarta', 'quinta', 'sexta', 'sábado', 'domingo']) {
      await findDay(page, day).uncheck();
    }

    await form.getByRole('button', { name: 'Remover', exact: true }).click();

    expect(await readRow(page, '8h às 10h')).toEqual([
      'Fechado',
      'Fechado',
      '6',
      '6',
      '6',
      '6',
      '6',
    ]);
  });

  it('AGEN-07 takes the row out when the time leaves every day', async () => {
    const page = await open();
    await findButton(page, 'Remover 8h às 10h').click();

    await findForm(page, 'Remover 8h às 10h')
      .getByRole('button', { name: 'Remover', exact: true })
      .click();

    expect(await readTimes(page)).toEqual(['10h às 12h', '14h às 16h', '16h às 18h']);
    expect(await isFocused(findButton(page, 'Novo horário'))).toBe(true);
  });

  it('AGEN-02 keeps an open new time when the tab changes', async () => {
    const page = await open();
    await findButton(page, 'Novo horário').click();
    await fillTime(page, '18:00', '20:00', '3');
    await findDay(page, 'segunda').check();

    await findTab(page, 'Por data').click();
    await findField(page, 'Início').waitFor({ state: 'detached' });
    await findTab(page, 'Semana padrão').click();

    expect(await findField(page, 'Início').inputValue()).toBe('18:00');
    expect(await findField(page, 'Vagas').inputValue()).toBe('3');
    expect(await findDay(page, 'segunda').isChecked()).toBe(true);
    // The focus stays where the person put it, and the arrows go on working.
    expect(await isFocused(findTab(page, 'Semana padrão'))).toBe(true);
  });

  const PUT_WEEK = 'PUT /api/v1/store/schedule';
  const save = (page: Page) => findButton(page, 'Salvar agenda').click();
  const readSent = () =>
    api
      .received(PUT_WEEK)
      .map(({ body }) => JSON.parse(body) as { minLeadHours: number; windows: unknown[] });
  const findNotice = (page: Page) => page.getByRole('status').filter({ hasText: 'a agenda atual' });
  const readDates = (page: Page) =>
    findNotice(page)
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute('href')]));

  async function addTime(page: Page, startsAt: string, endsAt: string, day: string) {
    await findButton(page, 'Novo horário').click();
    await fillTime(page, startsAt, endsAt, '3');
    await findDay(page, day).check();
    await findButton(page, 'Adicionar à grade').click();
  }

  it('AGEN-05 saves the new time on each chosen day, and it is there after reloading', async () => {
    api.schedule.windows = [];
    const page = await open();
    await addTime(page, '08:00', '10:00', 'terça');

    await save(page);

    await page.getByText('Agenda salva.').waitFor();
    expect(readSent()).toEqual([{ minLeadHours: 2, windows: windowOn([2], '08:00', '10:00', 3) }]);
    await page.reload();
    await page.getByRole('rowheader', { name: '8h às 10h' }).waitFor();
    expect(await readRow(page, '8h às 10h')).toContain('3');
  });

  it('AGEN-06 saves the new number of vacancies of a day', async () => {
    api.schedule.windows = windowOn([5, 6], '10:00', '12:00', 10);
    const page = await open();
    await findCapacity(page, 'sexta', '10h às 12h').fill('7');

    await save(page);

    await page.getByText('Agenda salva.').waitFor();
    expect(readSent()[0]!.windows).toEqual([
      ...windowOn([5], '10:00', '12:00', 7),
      ...windowOn([6], '10:00', '12:00', 10),
    ]);
    expect(await findCapacity(page, 'sexta', '10h às 12h').inputValue()).toBe('7');
  });

  it('AGEN-50 saves the lead time that was chosen', async () => {
    const page = await open();
    await findLeadTime(page).selectOption('4');

    await save(page);

    await page.getByText('Agenda salva.').waitFor();
    expect(readSent()[0]!.minLeadHours).toBe(4);
  });

  it('AGEN-09 says which day and which times cross, and keeps what is on the screen', async () => {
    api.schedule.windows = windowOn([2], '08:00', '12:00', 6);
    const page = await open();
    await addTime(page, '10:00', '14:00', 'terça');

    await save(page);

    const alert = page.getByRole('alert').filter({ hasText: 'cruzam' });
    await alert.getByText('Há horários que se cruzam').waitFor();
    expect(await alert.innerText()).toContain('Terça: 8h às 12h e 10h às 14h se cruzam.');
    expect(await readTimes(page)).toEqual(['8h às 12h', '10h às 14h']);
    expect(api.schedule.windows).toEqual(windowOn([2], '08:00', '12:00', 6));
    expect(await page.getByText('Agenda salva.').count()).toBe(0);
  });

  it.each(['0', '100', 'dez', '', '1e1', '0x0A'])(
    'AGEN-13 marks the field of the vacancies that are refused: "%s"',
    async (typed) => {
      const page = await open();
      const capacity = findCapacity(page, 'sexta', '10h às 12h');
      await capacity.fill(typed);

      await save(page);

      await page.getByRole('alert').getByText('Sexta, 10h às 12h').waitFor();
      expect(await capacity.getAttribute('aria-invalid')).toBe('true');
      expect(await capacity.inputValue()).toBe(typed);
      expect(await isFocused(capacity)).toBe(true);
      await capacity.fill('5');
      expect(await capacity.getAttribute('aria-invalid')).toBeNull();
    },
  );

  it.each([
    ['an internal error', { status: 500, body: { code: 'INTERNAL_ERROR' } }],
    ['no answer', { status: 0, drop: true }],
  ])('AGEN-15 keeps what was typed and saves on the next try, after %s', async (_, answer) => {
    const page = await open();
    await findCapacity(page, 'sexta', '10h às 12h').fill('7');
    api.answer(PUT_WEEK, answer);

    await save(page);

    await page.getByText('Não foi possível salvar a agenda agora. Tente de novo.').waitFor();
    expect(await findCapacity(page, 'sexta', '10h às 12h').inputValue()).toBe('7');
    api.followContractOn(PUT_WEEK);
    await save(page);
    await page.getByText('Agenda salva.').waitFor();
    expect(await page.getByRole('alert').getByText('Não foi possível').count()).toBe(0);
  });

  it('AGEN-15 saves once when the button is used again while saving', async () => {
    const page = await open();
    let answer = () => {};
    api.hold = new Promise<void>((resolve) => (answer = resolve));

    await save(page);
    await findButton(page, 'Salvando').click({ force: true });
    answer();

    await page.getByText('Agenda salva.').waitFor();
    expect(api.received(PUT_WEEK)).toHaveLength(1);
  });

  it('AGEN-22 AGEN-74 says how many dates did not change, and lists each one', async () => {
    api.schedule.unchangedDates = ['2027-01-02', '2027-01-09'];
    const page = await open();

    await save(page);

    await findNotice(page).getByText('2 datas mantêm a agenda atual').waitFor();
    expect(await readDates(page)).toEqual([
      ['sáb., 2 de janeiro', '/painel/agenda?data=2027-01-02'],
      ['sáb., 9 de janeiro', '/painel/agenda?data=2027-01-09'],
    ]);
  });

  it('AGEN-22 says it in the singular for one date', async () => {
    api.schedule.unchangedDates = ['2027-01-02'];
    const page = await open();

    await save(page);

    await findNotice(page).getByText('1 data mantém a agenda atual').waitFor();
  });

  it('AGEN-23 confirms without the notice of dates when none stayed behind', async () => {
    const page = await open();

    await save(page);

    await page.getByText('Agenda salva.').waitFor();
    expect(await findNotice(page).count()).toBe(0);
  });

  it('AGEN-24 keeps the notice until it is dismissed', async () => {
    api.schedule.unchangedDates = ['2027-01-02'];
    const page = await browser.openPage({
      ...SIGNED_IN,
      path: PATH,
      clockStoppedAt: '2026-12-26T12:00:00Z',
    });
    pages.push(page);
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    // The content that arrived by streaming is only shown when some time passes.
    await page.clock.runFor(1_000);
    await save(page);
    await page.getByText('Agenda salva.').waitFor();
    await findNotice(page).waitFor();

    await page.clock.runFor(60_000);
    // The toast left with the time, and the notice stays.
    await page.getByText('Agenda salva.').waitFor({ state: 'detached' });
    await findTab(page, 'Por data').click();
    api.schedule.unchangedDates = [];
    await save(page);
    await page.getByText('Agenda salva.').waitFor();
    expect(await readDates(page)).toHaveLength(1);

    await findButton(page, 'Dispensar').click();
    await findNotice(page).waitFor({ state: 'detached' });
  });
});

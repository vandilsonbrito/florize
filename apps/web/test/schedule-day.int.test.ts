import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { getRecordKey, getWindowId, windowOn } from './fake-schedule';
import { isFocused } from './forms';

const PATH = '/painel/agenda';
/** A friday after the today of the fake api, which is saturday 2026-12-26. */
const FRIDAY = '2027-01-01';
const getDayRoute = (date: string) => `GET /api/v1/store/schedule/days/${date}`;
const putRoute = (date: string, startsAt: string) =>
  `PUT /api/v1/store/schedule/days/${date}/windows/${getWindowId(date, startsAt)}`;

describe('a date of the schedule', () => {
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

  async function open(date?: string, options: PageOptions = {}): Promise<Page> {
    const path = date === undefined ? PATH : `${PATH}?data=${date}`;
    const page = await browser.openPage({ ...SIGNED_IN, path, ...options });
    pages.push(page);
    // Shorter than the limit of a test, so the error tells which step stopped.
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findTab = (page: Page, name: string) => page.getByRole('tab', { name });
  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const findDate = (page: Page) => page.getByLabel('Data', { exact: true });
  const findDay = (page: Page) => page.getByRole('region', { name: 'Horários da data' });
  const findCapacity = (page: Page, day: string, time: string) =>
    findDay(page).getByRole('textbox', { name: `Vagas, ${day}, ${time}`, exact: true });
  const findSave = (page: Page, time: string) => findButton(page, `Salvar vagas de ${time}`);
  const findAlert = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text });
  const findNoTimes = (page: Page) => page.getByText('Não há horários neste dia.');

  /** The time, the vacancies and the reserved ones of each line of the day. */
  const readDay = (page: Page) =>
    findDay(page)
      .locator('tbody tr')
      .evaluateAll((rows) =>
        (rows as HTMLTableRowElement[]).map((row) => [
          row.cells[0]!.innerText,
          row.cells[1]!.querySelector('input')?.value ??
            row.cells[1]!.querySelector('span')!.innerText,
          row.cells[1]!.querySelector('small')!.innerText,
        ]),
      );

  /** A friday from 10h to 12h with 10 vacancies and 7 taken. */
  function reserveFriday(): void {
    api.schedule.windows = windowOn([5], '10:00', '12:00', 10);
    api.schedule.records[getRecordKey(FRIDAY, '10:00')] = {
      capacity: 10,
      reserved: 7,
      isBlocked: false,
    };
  }

  it('AGEN-26 opens on today of the store when the address has no date', async () => {
    const page = await open();

    await findTab(page, 'Por data').click();

    await findDay(page).waitFor();
    expect(await findDate(page).inputValue()).toBe('2026-12-26');
    expect(api.received(getDayRoute('2026-12-26'))).toHaveLength(1);
  });

  it('AGEN-27 shows the times of the chosen date in order of start', async () => {
    api.schedule.windows = [
      ...windowOn([5], '14:00', '16:00', 8),
      ...windowOn([5], '10:00', '12:00', 10),
    ];
    api.schedule.records[getRecordKey(FRIDAY, '14:00')] = {
      capacity: 5,
      reserved: 2,
      isBlocked: true,
    };
    const page = await open('2026-12-31');
    await findNoTimes(page).waitFor();

    await findDate(page).fill(FRIDAY);

    await findDay(page).locator('tbody tr').first().waitFor();
    expect(await readDay(page)).toEqual([
      ['10h às 12h', '10', '0 reserv.'],
      ['14h às 16h, bloqueado', '5', '2 reserv.'],
    ]);
    await expectUsable(page, 'day');
  });

  it('AGEN-08 shows the vacancies of the week and no reservation in a new date', async () => {
    api.schedule.windows = windowOn([6], '08:00', '12:00', 10);

    const page = await open('2027-01-02');

    await findDay(page).locator('tbody tr').waitFor();
    expect(await readDay(page)).toEqual([['8h às 12h', '10', '0 reserv.']]);
  });

  it('AGEN-28 says that the date has no time', async () => {
    api.schedule.windows = windowOn([5], '10:00', '12:00', 10);

    const page = await open('2027-01-02');

    await findNoTimes(page).waitFor();
    expect(await page.getByRole('table').count()).toBe(0);
  });

  it.each(['2027-02-30', 'amanha', ''])(
    'AGEN-84 opens "Por data" on today when the date of the address is "%s"',
    async (date) => {
      const page = await open(date);

      expect(await findTab(page, 'Por data').getAttribute('aria-selected')).toBe('true');
      expect(await findDate(page).inputValue()).toBe('2026-12-26');
    },
  );

  it('AGEN-83 opens "Por data" on the date of the address', async () => {
    const page = await open('2027-01-02');

    expect(await findTab(page, 'Por data').getAttribute('aria-selected')).toBe('true');
    expect(await findDate(page).inputValue()).toBe('2027-01-02');
  });

  // One zone on each side of UTC: a date that moves does it in only one of them.
  it.each(['Pacific/Kiritimati', 'America/Sao_Paulo'])(
    'AGEN-60 shows the date and the times of the store on a device in %s',
    async (timezoneId) => {
      api.schedule.windows = windowOn([6], '23:00', '23:59', 2);

      const page = await open('2026-12-26', { timezoneId });

      await findDay(page).locator('tbody tr').waitFor();
      expect(await readDay(page)).toEqual([['23h às 23h59', '2', '0 reserv.']]);
      expect(await page.getByRole('heading', { name: 'sáb., 26 de dezembro' }).count()).toBe(1);
    },
  );

  it('AGEN-29 saves the vacancies of one time on that date only', async () => {
    reserveFriday();
    const page = await open(FRIDAY);
    const capacity = findCapacity(page, 'sexta', '10h às 12h');
    await capacity.fill('12');

    await findSave(page, '10h às 12h').click();

    await page.getByText('Vagas salvas.').waitFor();
    expect(api.received(putRoute(FRIDAY, '10:00')).map(({ body }) => JSON.parse(body))).toEqual([
      { capacity: 12 },
    ]);
    expect(await capacity.inputValue()).toBe('12');
    expect(await findSave(page, '10h às 12h').count()).toBe(0);
    expect(api.schedule.windows).toEqual(windowOn([5], '10:00', '12:00', 10));
  });

  it('AGEN-31 marks the field and tells the day, the time and the reserved ones', async () => {
    reserveFriday();
    const page = await open(FRIDAY);
    const capacity = findCapacity(page, 'sexta', '10h às 12h');
    await capacity.fill('5');

    await findSave(page, '10h às 12h').click();

    const alert = findAlert(page, 'A capacidade ficou menor que o já reservado');
    await alert.waitFor();
    expect(await alert.innerText()).toContain(
      'Sexta, 10h às 12h, já tem 7 arranjos reservados. Mantenha pelo menos esse número. ' +
        'Para não receber novos pedidos, bloqueie o horário.',
    );
    expect(await capacity.getAttribute('aria-invalid')).toBe('true');
    expect(await capacity.inputValue()).toBe('5');
    expect(api.schedule.records[getRecordKey(FRIDAY, '10:00')]!.capacity).toBe(10);
    await expectUsable(page, 'below the reserved');
  });

  it('AGEN-63 keeps the page from scrolling to the side with a number to save', async () => {
    // A blocked time has a long name, so the grid is wider than the window and scrolls.
    reserveFriday();
    api.schedule.records[getRecordKey(FRIDAY, '10:00')]!.isBlocked = true;
    const page = await open(FRIDAY, { width: 320 });

    await findCapacity(page, 'sexta', '10h às 12h, bloqueado').fill('9');
    await findSave(page, '10h às 12h, bloqueado').waitFor();

    await expectUsable(page, 'a number to save');
  });

  it('AGEN-31 tells one reserved one in the singular', async () => {
    reserveFriday();
    api.schedule.records[getRecordKey(FRIDAY, '10:00')]!.capacity = 10;
    api.schedule.records[getRecordKey(FRIDAY, '10:00')]!.reserved = 2;
    api.answer(putRoute(FRIDAY, '10:00'), {
      status: 409,
      body: { code: 'CAPACITY_BELOW_RESERVED', details: { reservedUnits: 1 } },
    });
    const page = await open(FRIDAY);
    await findCapacity(page, 'sexta', '10h às 12h').fill('5');

    await findSave(page, '10h às 12h').click();

    const alert = findAlert(page, 'A capacidade ficou menor que o já reservado');
    await alert.waitFor();
    expect(await alert.innerText()).toContain('já tem 1 arranjo reservado. Mantenha');
  });

  it('AGEN-32 blocks the time from the alert, with the vacancies that it had', async () => {
    reserveFriday();
    const page = await open(FRIDAY);
    await findCapacity(page, 'sexta', '10h às 12h').fill('5');
    await findSave(page, '10h às 12h').click();

    await findButton(page, 'Bloquear horário').click();

    await findCapacity(page, 'sexta', '10h às 12h, bloqueado').waitFor();
    expect(await readDay(page)).toEqual([['10h às 12h, bloqueado', '10', '7 reserv.']]);
    expect(await findAlert(page, 'A capacidade ficou menor').count()).toBe(0);
    expect(api.schedule.records[getRecordKey(FRIDAY, '10:00')]).toEqual({
      capacity: 10,
      reserved: 7,
      isBlocked: true,
    });
  });

  it.each(['0', '100', 'dez', '2.5', ''])(
    'AGEN-76 refuses "%s" vacancies on the field, without asking the api',
    async (typed) => {
      reserveFriday();
      const page = await open(FRIDAY);
      const capacity = findCapacity(page, 'sexta', '10h às 12h');
      await capacity.fill(typed);

      await findSave(page, '10h às 12h').click();

      await findAlert(page, 'Use um número inteiro de 1 a 99').waitFor();
      expect(await capacity.getAttribute('aria-invalid')).toBe('true');
      expect(api.received(putRoute(FRIDAY, '10:00'))).toHaveLength(0);
    },
  );

  it('AGEN-65 says that the time does not exist any more, and reads the date again', async () => {
    reserveFriday();
    const page = await open(FRIDAY);
    await findCapacity(page, 'sexta', '10h às 12h').fill('12');
    api.schedule.windows = [];

    await findSave(page, '10h às 12h').click();

    await findAlert(page, 'Este horário não existe mais').waitFor();
    await findNoTimes(page).waitFor();
    expect(api.received(getDayRoute(FRIDAY))).toHaveLength(2);
  });

  it('AGEN-15 keeps what was typed when the vacancies are not saved', async () => {
    reserveFriday();
    const page = await open(FRIDAY);
    const capacity = findCapacity(page, 'sexta', '10h às 12h');
    await capacity.fill('12');
    api.answer(putRoute(FRIDAY, '10:00'), { status: 500, body: { code: 'INTERNAL_ERROR' } });

    await findSave(page, '10h às 12h').click();

    await findAlert(page, 'Não foi possível salvar as vagas agora').waitFor();
    expect(await capacity.inputValue()).toBe('12');
    api.followContractOn(putRoute(FRIDAY, '10:00'));
    await findSave(page, '10h às 12h').click();
    await page.getByText('Vagas salvas.').waitFor();
  });

  it('AGEN-43 says that the date is closed and how many stay reserved', async () => {
    reserveFriday();
    api.schedule.closures[FRIDAY] = 'Feriado';

    const page = await open(FRIDAY);

    const closed = page.getByRole('status').filter({ hasText: 'Data fechada' });
    await closed.waitFor();
    expect(await closed.innerText()).toContain('Feriado');
    expect(await closed.innerText()).toContain('7 arranjos continuam reservados.');
  });

  it('AGEN-43 says that a closed date has no reserved one', async () => {
    api.schedule.windows = windowOn([5], '10:00', '12:00', 10);
    api.schedule.closures[FRIDAY] = null;

    const page = await open(FRIDAY);

    const closed = page.getByRole('status').filter({ hasText: 'Data fechada' });
    await closed.waitFor();
    expect(await closed.innerText()).toContain('Não há arranjos reservados.');
  });

  it('AGEN-77 shows a past date without any control to change it', async () => {
    api.schedule.windows = windowOn([5], '10:00', '12:00', 10);
    api.schedule.records[getRecordKey('2026-12-25', '10:00')] = {
      capacity: 10,
      reserved: 9,
      isBlocked: true,
    };

    const page = await open('2026-12-25');

    await findDay(page).locator('tbody tr').waitFor();
    expect(await readDay(page)).toEqual([['10h às 12h, bloqueado', '10', '9 reserv.']]);
    expect(await findDay(page).locator('input:not([type="date"]), tbody button').count()).toBe(0);
  });

  it('AGEN-62 says that the date did not load, and tries again', async () => {
    api.answer(getDayRoute(FRIDAY), { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await open(FRIDAY);
    await page.getByRole('heading', { name: 'Não foi possível carregar este dia' }).waitFor();
    expect(await findNoTimes(page).count()).toBe(0);

    api.followContractOn(getDayRoute(FRIDAY));
    await findButton(page, 'Tentar de novo').click();

    await findNoTimes(page).or(findDay(page).locator('tbody tr').first()).waitFor();
  });

  it('AGEN-61 shows the loading component while the date is on its way', async () => {
    let answer = () => {};
    const after = new Promise<void>((resolve) => (answer = resolve));
    api.answer(getDayRoute(FRIDAY), {
      status: 200,
      body: { date: FRIDAY, isPast: false, closure: null, windows: [] },
      after,
    });
    const page = await open(undefined);
    await findTab(page, 'Por data').click();
    await findDate(page).fill(FRIDAY);

    await page.getByRole('status').getByText('Carregando o dia').waitFor();
    expect(await findNoTimes(page).count()).toBe(0);
    answer();
    await findNoTimes(page).waitFor();
  });

  it('AGEN-02 AGEN-94 keeps what was typed here when the week is saved', async () => {
    reserveFriday();
    const page = await open(FRIDAY);
    await findCapacity(page, 'sexta', '10h às 12h').fill('12');
    await findTab(page, 'Semana padrão').click();

    await findButton(page, 'Salvar agenda').click();

    await page.getByText('Agenda salva.').waitFor();
    await findTab(page, 'Por data').click();
    expect(await findCapacity(page, 'sexta', '10h às 12h').inputValue()).toBe('12');
    expect(api.requests.filter(({ route }) => route.startsWith('PUT '))).toHaveLength(1);
  });

  it('AGEN-75 opens the date of the notice, without leaving the page', async () => {
    api.schedule.unchangedDates = ['2027-01-02'];
    const page = await open();
    const capacity = page.getByRole('textbox', { name: 'Vagas, sexta, 10h às 12h' });
    await findButton(page, 'Salvar agenda').click();
    await page.getByText('Agenda salva.').waitFor();
    // Typed after the save: a new load of the page would lose it.
    await capacity.fill('33');

    await page.getByRole('link', { name: 'sáb., 2 de janeiro' }).click();

    await findDay(page).waitFor();
    expect(await findTab(page, 'Por data').getAttribute('aria-selected')).toBe('true');
    expect(await findDate(page).inputValue()).toBe('2027-01-02');
    expect(await isFocused(findTab(page, 'Por data'))).toBe(true);
    await findTab(page, 'Semana padrão').click();
    expect(await capacity.inputValue()).toBe('33');
  });
});

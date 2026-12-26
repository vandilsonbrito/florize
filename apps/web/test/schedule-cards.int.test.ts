import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { getRecordKey, getWindowId, windowOn } from './fake-schedule';
import { isFocused } from './forms';

/** A friday after the today of the fake api, which is saturday 2026-12-26. */
const FRIDAY = '2027-01-01';
const closureRoute = (method: string, date: string) =>
  `${method} /api/v1/store/schedule/closures/${date}`;
const blockRoute = (method: string, date: string, startsAt: string) =>
  `${method} /api/v1/store/schedule/days/${date}/windows/${getWindowId(date, startsAt)}/block`;
const CLOSURES_PAGE = 'GET /api/v1/store/schedule/closures?page=1&pageSize=100';
const FOLLOWS_WEEK = 'Este horário deixa de seguir a semana padrão nesta data.';

describe('the closed dates and the blocked times of the schedule', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.schedule.windows = windowOn([5], '10:00', '12:00', 40);
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(options: PageOptions = {}): Promise<Page> {
    const path = `/painel/agenda?data=${FRIDAY}`;
    const page = await browser.openPage({ ...SIGNED_IN, path, ...options });
    pages.push(page);
    // Shorter than the limit of a test, so the error tells which step stopped.
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findCard = (page: Page, title: string) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name: title }) });
  const findClosures = (page: Page) => findCard(page, 'Datas fechadas');
  const findBlocks = (page: Page) => findCard(page, 'Horários bloqueados');
  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const findDialog = (page: Page) => page.getByRole('alertdialog');
  /** The lines of text of each item, without its button. */
  const readItems = async (card: ReturnType<typeof findCard>) =>
    (await card.locator('li > div').allInnerTexts()).map((text) => text.split('\n'));

  function reserveFriday(reserved: number, isBlocked = false): void {
    api.schedule.records[getRecordKey(FRIDAY, '10:00')] = { capacity: 40, reserved, isBlocked };
  }

  async function fillClosure(page: Page, date: string, reason = ''): Promise<void> {
    await findButton(page, 'Fechar uma data').click();
    await findClosures(page).getByLabel('Data', { exact: true }).fill(date);
    await findClosures(page).getByLabel('Motivo (opcional)').fill(reason);
    await findButton(page, 'Fechar data').click();
  }

  async function chooseTime(page: Page, date: string): Promise<void> {
    await findButton(page, 'Bloquear um horário').click();
    await findBlocks(page).getByLabel('Data', { exact: true }).fill(date);
    const select = findBlocks(page).getByLabel('Horário', { exact: true });
    await select.selectOption({ label: '10h às 12h' });
  }

  const sentTo = (route: string) => api.received(route).map(({ body }) => JSON.parse(body));

  it('AGEN-44 AGEN-79 lists the closed dates from today on, in order, with the reason', async () => {
    api.schedule.closures = { '2027-01-05': null, '2027-01-01': 'Feriado', '2026-12-25': 'Natal' };

    const page = await open();

    await findClosures(page).locator('li').first().waitFor();
    expect(await readItems(findClosures(page))).toEqual([
      ['sex., 1 de janeiro', 'Feriado'],
      ['ter., 5 de janeiro'],
    ]);
    await expectUsable(page, 'closed dates');
  });

  it('AGEN-38 lists the blocked times with how many are reserved', async () => {
    api.schedule.windows = [
      ...windowOn([5], '10:00', '12:00', 40),
      ...windowOn([6], '08:00', '10:00', 6),
    ];
    reserveFriday(9, true);
    api.schedule.records[getRecordKey('2027-01-02', '08:00')] = {
      capacity: 6,
      reserved: 1,
      isBlocked: true,
    };
    api.schedule.records[getRecordKey('2027-01-08', '10:00')] = {
      capacity: 40,
      reserved: 0,
      isBlocked: true,
    };

    const page = await open();

    await findBlocks(page).locator('li').first().waitFor();
    expect(await readItems(findBlocks(page))).toEqual([
      ['sex., 1 de janeiro, 10h às 12h', '9 reservados, sem novos pedidos'],
      ['sáb., 2 de janeiro, 8h às 10h', '1 reservado, sem novos pedidos'],
      ['sex., 8 de janeiro, 10h às 12h', 'Sem novos pedidos'],
    ]);
  });

  it('AGEN-44 shows and reopens a date beyond the first page of the list', async () => {
    const dates = Array.from({ length: 101 }, (_, day) =>
      new Date(Date.UTC(2027, 0, 1 + day)).toISOString().slice(0, 10),
    );
    api.schedule.closures = Object.fromEntries(dates.map((date) => [date, null]));
    const page = await open();

    await findButton(page, 'Reabrir dom., 11 de abril').click();

    await page.getByText('Data reaberta.').waitFor();
    await expect.poll(() => findClosures(page).locator('li').count()).toBe(100);
  });

  it('AGEN-44 says that the list did not load, and tries again', async () => {
    api.answer(CLOSURES_PAGE, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    const page = await open();
    await findClosures(page).getByText('Não foi possível carregar a lista.').waitFor();
    expect(await findClosures(page).getByText('Nenhuma data fechada.').count()).toBe(0);

    api.followContractOn(CLOSURES_PAGE);
    await findClosures(page).getByRole('button', { name: 'Tentar de novo' }).click();

    await findClosures(page).getByText('Nenhuma data fechada.').waitFor();
  });

  it('AGEN-41 AGEN-79 closes a date without reservation and without reason', async () => {
    const page = await open();

    await fillClosure(page, FRIDAY);

    await page.getByText('Data fechada.', { exact: true }).waitFor();
    expect(sentTo(closureRoute('PUT', FRIDAY))).toEqual([
      { reason: null, expectedReservedUnits: 0 },
    ]);
    await findClosures(page).locator('li').waitFor();
    expect(await readItems(findClosures(page))).toEqual([['sex., 1 de janeiro']]);
    await page.getByRole('status').filter({ hasText: 'Não há arranjos reservados.' }).waitFor();
    expect(await isFocused(findButton(page, 'Fechar uma data'))).toBe(true);
    expect(await findDialog(page).count()).toBe(0);
  });

  it('AGEN-106 says how many are reserved, and closes only after the confirmation', async () => {
    reserveFriday(30);
    const page = await open();

    await fillClosure(page, FRIDAY, 'Feriado');

    await findDialog(page).waitFor();
    expect(await findDialog(page).innerText()).toContain('30 arranjos estão reservados');
    expect(api.received(closureRoute('PUT', FRIDAY))).toHaveLength(0);
    await expectUsable(page, 'confirmation');

    await findDialog(page).getByRole('button', { name: 'Fechar data' }).click();

    await page.getByText('Data fechada.', { exact: true }).waitFor();
    expect(sentTo(closureRoute('PUT', FRIDAY))).toEqual([
      { reason: 'Feriado', expectedReservedUnits: 30 },
    ]);
    expect(api.schedule.closures).toEqual({ [FRIDAY]: 'Feriado' });
    expect(await isFocused(findButton(page, 'Fechar uma data'))).toBe(true);
  });

  it('AGEN-106 asks again with the new number when the total changed', async () => {
    reserveFriday(30);
    const page = await open();
    await fillClosure(page, FRIDAY);
    await findDialog(page).waitFor();
    reserveFriday(32);

    await findDialog(page).getByRole('button', { name: 'Fechar data' }).click();

    await findDialog(page).getByText('32 arranjos estão reservados').waitFor();
    expect(api.schedule.closures).toEqual({});

    await findDialog(page).getByRole('button', { name: 'Fechar data' }).click();

    await page.getByText('Data fechada.', { exact: true }).waitFor();
    expect(sentTo(closureRoute('PUT', FRIDAY)).at(-1)).toEqual({
      reason: null,
      expectedReservedUnits: 32,
    });
  });

  it('AGEN-106 changes nothing when the person gives up', async () => {
    reserveFriday(30);
    const page = await open();
    await fillClosure(page, FRIDAY, 'Feriado');

    await findDialog(page).getByRole('button', { name: 'Manter aberta' }).click();

    expect(await findClosures(page).getByLabel('Motivo (opcional)').inputValue()).toBe('Feriado');
    await findClosures(page).getByRole('button', { name: 'Desistir' }).click();
    expect(await findClosures(page).getByLabel('Motivo (opcional)').count()).toBe(0);
    expect(await isFocused(findButton(page, 'Fechar uma data'))).toBe(true);
    expect(api.received(closureRoute('PUT', FRIDAY))).toHaveLength(0);
    expect(api.schedule.closures).toEqual({});
  });

  it.each([
    ['2026-12-25', 'Use uma data de hoje em diante.'],
    ['', 'Escolha uma data.'],
  ])('AGEN-46 refuses "%s" on the field of the date', async (date, message) => {
    const page = await open();

    await fillClosure(page, date);

    const field = findClosures(page).getByLabel('Data', { exact: true });
    await findClosures(page).getByText(message).waitFor();
    expect(await field.getAttribute('aria-invalid')).toBe('true');
    expect(await isFocused(field)).toBe(true);
    expect(api.schedule.closures).toEqual({});
  });

  it('AGEN-80 refuses a reason of more than 100 characters on its field', async () => {
    const page = await open();

    await fillClosure(page, FRIDAY, 'a'.repeat(101));

    const field = findClosures(page).getByLabel('Motivo (opcional)');
    await findClosures(page).getByText('Use até 100 caracteres.').waitFor();
    expect(await field.getAttribute('aria-invalid')).toBe('true');
    expect(api.received(closureRoute('PUT', FRIDAY))).toHaveLength(0);
  });

  it('AGEN-80 counts an emoji of the reason as one character, as the api does', async () => {
    const page = await open();

    await fillClosure(page, FRIDAY, '🌷'.repeat(100));

    await page.getByText('Data fechada.', { exact: true }).waitFor();
    expect(api.schedule.closures).toEqual({ [FRIDAY]: '🌷'.repeat(100) });
  });

  it('AGEN-47 keeps one entry after a double click', async () => {
    const page = await open();
    await findButton(page, 'Fechar uma data').click();

    await findButton(page, 'Fechar data').dblclick();

    await page.getByText('Data fechada.', { exact: true }).waitFor();
    await findClosures(page).locator('li').waitFor();
    expect(await findClosures(page).locator('li').count()).toBe(1);
    expect(api.received(closureRoute('PUT', FRIDAY))).toHaveLength(1);
  });

  it('AGEN-45 reopens a date, which leaves the list', async () => {
    api.schedule.closures = { [FRIDAY]: 'Feriado' };
    const page = await open();

    await findButton(page, 'Reabrir sex., 1 de janeiro').click();

    await findClosures(page).getByText('Nenhuma data fechada.').waitFor();
    expect(api.schedule.closures).toEqual({});
    await expect.poll(() => page.getByText('Data fechada', { exact: true }).count()).toBe(0);
    expect(await isFocused(findButton(page, 'Fechar uma data'))).toBe(true);
  });

  it('AGEN-35 AGEN-104 warns before the time stops to follow the week, and blocks it', async () => {
    const page = await open();

    await chooseTime(page, FRIDAY);

    await findBlocks(page).getByText(FOLLOWS_WEEK).waitFor();
    expect(api.received(blockRoute('PUT', FRIDAY, '10:00'))).toHaveLength(0);
    await expectUsable(page, 'warning');

    await findBlocks(page).getByRole('button', { name: 'Bloquear horário' }).click();

    await page.getByText('Horário bloqueado.', { exact: true }).waitFor();
    await findBlocks(page).locator('li').waitFor();
    expect(Object.keys(api.schedule.records)).toEqual([getRecordKey(FRIDAY, '10:00')]);
    await page.getByRole('textbox', { name: 'Vagas, sexta, 10h às 12h, bloqueado' }).waitFor();
    expect(await isFocused(findButton(page, 'Bloquear um horário'))).toBe(true);
  });

  it('AGEN-104 does not warn about a time that already has a record', async () => {
    reserveFriday(2);
    const page = await open();

    await chooseTime(page, FRIDAY);

    expect(await findBlocks(page).getByText(FOLLOWS_WEEK).count()).toBe(0);
  });

  it('AGEN-35 asks for the time, and changes nothing when the person gives up', async () => {
    const page = await open();
    await findButton(page, 'Bloquear um horário').click();
    const select = findBlocks(page).getByLabel('Horário', { exact: true });
    await select.locator('option', { hasText: '10h às 12h' }).waitFor({ state: 'attached' });

    await findBlocks(page).getByRole('button', { name: 'Bloquear horário' }).click();

    await findBlocks(page).getByText('Escolha um horário.').waitFor();
    expect(await isFocused(select)).toBe(true);
    await findBlocks(page).getByRole('button', { name: 'Desistir' }).click();
    expect(await select.count()).toBe(0);
    expect(api.requests.filter(({ route }) => route.startsWith('PUT '))).toHaveLength(0);
  });

  it('AGEN-46 refuses a past date to block', async () => {
    const page = await open();
    await findButton(page, 'Bloquear um horário').click();

    const field = findBlocks(page).getByLabel('Data', { exact: true });
    await field.fill('2026-12-25');
    // The field shows a new error when the person leaves it.
    await field.blur();

    await findBlocks(page).getByText('Use uma data de hoje em diante.').waitFor();
  });

  it('AGEN-39 AGEN-105 frees a time, which keeps the vacancies that it had', async () => {
    reserveFriday(9, true);
    const page = await open();

    await findButton(page, 'Liberar sex., 1 de janeiro, 10h às 12h').click();

    await findBlocks(page).getByText('Nenhum horário bloqueado.').waitFor();
    expect(api.received(blockRoute('DELETE', FRIDAY, '10:00'))).toHaveLength(1);
    expect(api.schedule.records[getRecordKey(FRIDAY, '10:00')]).toEqual({
      capacity: 40,
      reserved: 9,
      isBlocked: false,
    });
    await page.getByRole('textbox', { name: 'Vagas, sexta, 10h às 12h', exact: true }).waitFor();
    expect(await isFocused(findButton(page, 'Bloquear um horário'))).toBe(true);
  });

  it('AGEN-38 lists the time blocked from the alert of the vacancies', async () => {
    reserveFriday(9);
    const page = await open();
    await page.getByRole('textbox', { name: 'Vagas, sexta, 10h às 12h' }).fill('5');
    await findButton(page, 'Salvar vagas de 10h às 12h').click();

    await page.getByRole('alert').getByRole('button', { name: 'Bloquear horário' }).click();

    await findBlocks(page).locator('li').waitFor();
    expect(await findBlocks(page).locator('li').count()).toBe(1);
  });

  it('AGEN-02 keeps what was typed in both forms when the tab changes', async () => {
    const page = await open();
    await findButton(page, 'Fechar uma data').click();
    await findClosures(page).getByLabel('Motivo (opcional)').fill('Balanço');
    await chooseTime(page, '2027-01-08');

    await page.getByRole('tab', { name: 'Semana padrão' }).click();
    await page.getByRole('tab', { name: 'Por data' }).click();

    expect(await findClosures(page).getByLabel('Motivo (opcional)').inputValue()).toBe('Balanço');
    expect(await findBlocks(page).getByLabel('Data', { exact: true }).inputValue()).toBe(
      '2027-01-08',
    );
  });

  it('AGEN-38 AGEN-44 fits a window of 320 px with both forms open', async () => {
    api.schedule.closures = { [FRIDAY]: 'Inventário da loja inteira, com a equipe toda' };
    reserveFriday(9, true);
    const page = await open({ width: 320 });
    await findButton(page, 'Fechar uma data').click();
    await findButton(page, 'Bloquear um horário').click();

    await expectUsable(page, 'narrow');
  });
});

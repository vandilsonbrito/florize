import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { getRecordKey, windowOn } from './fake-schedule';

/** A friday after the today of the fake api, which is saturday 2026-12-26. */
const FRIDAY = '2027-01-01';
const CONTROLS = [
  'Salvar agenda',
  'Novo horário',
  'Editar',
  'Remover',
  'Fechar uma data',
  'Reabrir',
  'Bloquear um horário',
  'Bloquear horário',
  'Liberar',
  'Salvar vagas',
];

describe('the schedule of the staff', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.person = STAFF;
    api.schedule.minLeadHours = 4;
    api.schedule.windows = windowOn([5], '10:00', '12:00', 10);
    api.schedule.records[getRecordKey(FRIDAY, '10:00')] = {
      capacity: 12,
      reserved: 7,
      isBlocked: true,
    };
    api.schedule.closures = { '2027-01-05': 'Balanço' };
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(path = '/painel/agenda', width?: number): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path, width });
    pages.push(page);
    // Shorter than the limit of a test, so the error tells which step stopped.
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const countControls = async (page: Page) =>
    page.getByRole('button', { name: new RegExp(`^(${CONTROLS.join('|')})`) }).count();

  it('AGEN-53 shows the week and the lead time', async () => {
    const page = await open();

    const week = page.getByRole('region', { name: 'Vagas por semana' });
    await week.waitFor();
    expect(await week.locator('tbody th').allInnerTexts()).toEqual(['10h às 12h']);
    expect(await week.locator('tbody td').filter({ hasText: '10' }).count()).toBe(1);
    await page.getByText('4 horas antes do horário').waitFor();
    await expectUsable(page, 'week of the staff');
  });

  it('AGEN-54 has no control to change the week', async () => {
    const page = await open();
    await page.getByRole('region', { name: 'Vagas por semana' }).waitFor();

    expect(await countControls(page)).toBe(0);
    expect(await page.locator('main :is(input, select, textarea)').count()).toBe(0);
  });

  it('AGEN-53 shows the vacancies, the reserved ones and both lists of a date', async () => {
    const page = await open(`/painel/agenda?data=${FRIDAY}`);

    const day = page.getByRole('region', { name: 'Horários da data' });
    await day.waitFor();
    expect(await day.locator('tbody tr').innerText()).toMatch(/bloqueado\s+12\s+7 reserv\./);
    await page.getByText('ter., 5 de janeiro').waitFor();
    await page.getByText('Balanço').waitFor();
    await page.getByText('7 reservados, sem novos pedidos').waitFor();
    await expectUsable(page, 'day of the staff');
  });

  it('AGEN-54 has no control to change a date, but the choice of the date', async () => {
    const page = await open(`/painel/agenda?data=${FRIDAY}`);
    await page.getByText('7 reservados, sem novos pedidos').waitFor();
    await page.getByText('Balanço').waitFor();

    expect(await countControls(page)).toBe(0);
    expect(await page.locator('main :is(input, select, textarea)').count()).toBe(1);
    expect(await page.getByLabel('Data', { exact: true }).isEditable()).toBe(true);
  });

  it('AGEN-53 AGEN-54 fits a window of 320 px', async () => {
    const page = await open(`/painel/agenda?data=${FRIDAY}`, 320);
    await page.getByText('Balanço').waitFor();

    await expectUsable(page, 'narrow');
  });
});

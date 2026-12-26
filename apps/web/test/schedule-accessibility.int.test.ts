import type { Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { getRecordKey } from './fake-schedule';

// 320 px is the narrowest window of the project, below the narrowest one of the design.
const WIDTHS = [320, 390, 640, 1280];
const PATH = '/painel/agenda';
/** The today of the fake api, a saturday, and the friday after it. */
const TODAY = '2026-12-26';
const FRIDAY = '2027-01-01';
const CLOSED = '2027-01-02';
// Enough to cross the menu and the whole grid.
const STOPS = 100;

describe('the schedule, from 320 to 1,280 px', () => {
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

  async function open(width: number): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path: PATH, width });
    pages.push(page);
    // Shorter than the limit of a test, so the error tells which step stopped.
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const findTab = (page: Page, name: string) => page.getByRole('tab', { name });
  const findForm = (page: Page, name: string) => page.getByRole('form', { name });
  const findDate = (scope: Page | Locator) => scope.getByLabel('Data', { exact: true });
  const findCard = (page: Page, title: string) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name: title }) });
  const findCapacity = (page: Page, day: string, time: string) =>
    page.getByRole('textbox', { name: `Vagas, ${day}, ${time}`, exact: true });

  /** A friday with reservations, a closed saturday and a blocked time, so that both cards list. */
  function fillSchedule(): void {
    api.schedule.records[getRecordKey(FRIDAY, '08:00')] = {
      capacity: 6,
      reserved: 4,
      isBlocked: false,
    };
    api.schedule.records[getRecordKey(FRIDAY, '10:00')] = {
      capacity: 10,
      reserved: 9,
      isBlocked: true,
    };
    api.schedule.closures = { [CLOSED]: 'Recesso de fim de ano' };
  }

  it.each(WIDTHS)('AGEN-63 has no axe violation in the week tab at %i px', async (width) => {
    api.schedule.unchangedDates = [FRIDAY, CLOSED];
    const page = await open(width);
    await findCapacity(page, 'sexta', '8h às 10h').waitFor();
    await expectUsable(page, 'full grid');

    await findButton(page, 'Novo horário').click();
    await findButton(page, 'Adicionar à grade').click();
    await findForm(page, 'Novo horário').locator('[aria-invalid="true"]').first().waitFor();
    await expectUsable(page, 'form with errors');

    await findButton(page, 'Desistir').click();
    await findButton(page, 'Salvar agenda').click();
    await page.getByText('2 datas mantêm a agenda atual').waitFor();
    await expectUsable(page, 'notice of dates');
  });

  it.each(WIDTHS)('AGEN-63 has no axe violation in the date tab at %i px', async (width) => {
    fillSchedule();
    const page = await open(width);
    await findTab(page, 'Por data').click();
    await findCard(page, 'Datas fechadas').locator('li').first().waitFor();
    await findCard(page, 'Horários bloqueados').locator('li').first().waitFor();
    await findDate(page).fill(FRIDAY);
    await findCapacity(page, 'sexta', '8h às 10h').fill('1');
    await findButton(page, 'Salvar vagas de 8h às 10h').click();
    await findButton(page, 'Bloquear horário').waitFor();
    await expectUsable(page, 'cards with items and alert of the vacancies');

    await findDate(page).fill(CLOSED);
    await page.getByText('Data fechada', { exact: true }).waitFor();
    await expectUsable(page, 'closed date');

    await findButton(page, 'Fechar uma data').click();
    const closing = findForm(page, 'Fechar uma data');
    await findDate(closing).fill('');
    await findButton(page, 'Fechar data').click();
    await closing.getByText('Escolha uma data.').waitFor();
    await findButton(page, 'Bloquear um horário').click();
    const blocking = findForm(page, 'Bloquear um horário');
    await findDate(blocking).fill(FRIDAY);
    await blocking.getByRole('option', { name: '8h às 10h' }).waitFor({ state: 'attached' });
    await findButton(page, 'Bloquear horário').click();
    await blocking.getByText('Escolha um horário.').waitFor();
    await expectUsable(page, 'both forms with errors');

    await blocking.getByLabel('Horário', { exact: true }).selectOption({ label: '14h às 16h' });
    await page.getByText('deixa de seguir a semana padrão').waitFor();
    await findDate(closing).fill(FRIDAY);
    // The error leaves with the focus, and the button goes up: leave the field before the click.
    await findDate(closing).blur();
    await findButton(page, 'Fechar data').click();
    await page.getByRole('alertdialog').waitFor();
    await expectUsable(page, 'confirmation of the closing');
  });

  it.each(WIDTHS)('AGEN-63 has no axe violation for the staff at %i px', async (width) => {
    api.person = STAFF;
    fillSchedule();
    const page = await open(width);
    await page.getByRole('region', { name: 'Vagas por semana' }).waitFor();
    await expectUsable(page, 'week of the staff');

    await findTab(page, 'Por data').click();
    await findCard(page, 'Datas fechadas').locator('li').first().waitFor();
    await findCard(page, 'Horários bloqueados').locator('li').first().waitFor();
    await findDate(page).fill(CLOSED);
    await page.getByText('Data fechada', { exact: true }).waitFor();
    await expectUsable(page, 'date of the staff');
  });

  it.each(WIDTHS)(
    'AGEN-02 creates a time, saves and closes a date with the keyboard at %i px',
    async (width) => {
      api.schedule.records[getRecordKey(TODAY, '08:00')] = {
        capacity: 6,
        reserved: 2,
        isBlocked: false,
      };
      const page = await open(width);
      const addButton = findButton(page, 'Novo horário');
      const form = findForm(page, 'Novo horário');

      await tabTo(page, addButton, STOPS);
      await page.keyboard.press('Enter');
      await expectFocusOn(page, form.getByLabel('Início'));
      // With the "a" of the morning, which a clock of 24 hours ignores.
      await page.keyboard.type('0600a');
      await tabTo(page, form.getByLabel('Fim'));
      await page.keyboard.type('0800a');
      await tabTo(page, form.getByRole('checkbox', { name: 'sexta', exact: true }));
      await page.keyboard.press('Space');
      await tabTo(page, form.getByLabel('Vagas', { exact: true }));
      await page.keyboard.type('5');
      await tabTo(page, findButton(page, 'Adicionar à grade'));
      await page.keyboard.press('Enter');
      await expectFocusOn(page, addButton);
      expect(await findCapacity(page, 'sexta', '6h às 8h').inputValue()).toBe('5');

      const saveButton = findButton(page, 'Salvar agenda');
      await tabTo(page, saveButton, STOPS, 'Shift+Tab');
      await page.keyboard.press('Enter');
      await page.getByText('Agenda salva.').waitFor();
      await expectFocusOn(page, saveButton);

      await tabTo(page, findTab(page, 'Semana padrão'));
      await page.keyboard.press('ArrowRight');
      await expectFocusOn(page, findTab(page, 'Por data'));
      await page.getByText('2 reserv.').waitFor();

      const opener = findButton(page, 'Fechar uma data');
      const closing = findForm(page, 'Fechar uma data');
      await tabTo(page, opener, STOPS);
      await page.keyboard.press('Enter');
      // The form starts with the date of the tab, which is the one to close.
      await expectFocusOn(page, findDate(closing));
      await tabTo(page, closing.getByLabel('Motivo (opcional)'));
      await page.keyboard.type('Balanço');
      const submit = closing.getByRole('button', { name: 'Fechar data' });
      await tabTo(page, submit);
      await page.keyboard.press('Enter');

      const dialog = page.getByRole('alertdialog');
      await dialog.waitFor();
      await expectFocusOn(page, dialog.getByRole('button', { name: 'Manter aberta' }));
      await page.keyboard.press('Escape');
      await expectFocusOn(page, submit);
      await page.keyboard.press('Enter');
      await dialog.waitFor();
      await tabTo(page, dialog.getByRole('button', { name: 'Fechar data' }));
      await page.keyboard.press('Enter');

      await page.getByText('Data fechada.').waitFor();
      await expectFocusOn(page, opener);
      expect(api.schedule.closures[TODAY]).toBe('Balanço');
    },
  );
});

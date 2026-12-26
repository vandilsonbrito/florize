import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { area } from './fake-areas';
import { waitForForm } from './forms';

// 320 px is the narrowest window of the project, below the narrowest one of the design.
const WIDTHS = [320, 390, 640, 1280];
const PATH = '/painel/areas';
const SERVED = '80420500';
const NOT_SERVED = '81900000';
// As long as a name can be, and without a space to break at.
const LONG_NAME = 'Jardimdasaméricas'.padEnd(60, 'a');
// Enough to cross the menu and the whole list.
const STOPS = 60;

describe('the delivery areas, from 320 to 1,280 px', () => {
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

  async function open(width: number, path = PATH): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path, width });
    pages.push(page);
    // Shorter than the limit of a test, so the error tells which step stopped.
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findCep = (page: Page) => page.getByRole('textbox', { name: 'CEP', exact: true });
  const findSwitch = (page: Page, name: string) =>
    page.getByRole('main').getByRole('switch', { name, exact: true });
  const findSave = (page: Page) => page.getByRole('button', { name: 'Salvar área' });
  const findAlert = (page: Page) => page.getByRole('main').getByRole('alert');

  /** Presses the switch with the focus and waits for its save: until then, it takes no other. */
  async function pressAndSave(page: Page): Promise<void> {
    const saved = page.waitForResponse((response) => response.url().endsWith('/active'));
    await page.keyboard.press('Space');
    await (await saved).finished();
  }

  it.each(WIDTHS)('AREA-58 has no axe violation in the list at %i px', async (width) => {
    api.areas.push(area(LONG_NAME, '82000000', '82000999', 123_456_789));
    const page = await open(width);
    await page.getByRole('row').filter({ hasText: 'Batel' }).waitFor();
    await expectUsable(page, 'list');

    await findCep(page).fill(SERVED);
    await page.getByText('Atendemos: área Batel').waitFor();
    await expectUsable(page, 'served CEP');

    await findCep(page).fill(NOT_SERVED);
    await page.getByText('Não atendemos esta região.').waitFor();
    await expectUsable(page, 'CEP not served');

    api.areas.push(area('Outra', '82020500', '82020600', 100));
    await findSwitch(page, 'Entrega em Santa Felicidade').click();
    await findAlert(page).filter({ hasText: 'não foi salva' }).waitFor();
    await expectUsable(page, 'refused switch');
  });

  it.each(WIDTHS)(
    'AREA-58 has no axe violation without areas and address at %i px',
    async (width) => {
      api.areas = [];
      api.pickup = { isEnabled: false, address: null };
      api.settings = { ...api.settings, isPublished: true };
      const page = await open(width);
      await page.getByRole('heading', { name: 'Nenhuma área cadastrada' }).waitFor();
      await expectUsable(page, 'empty list');

      await findSwitch(page, 'Retirada na loja').click();
      await page.getByRole('link', { name: 'Ir para Configurações' }).waitFor();
      await expectUsable(page, 'refused pickup');
    },
  );

  it.each(WIDTHS)('AREA-58 has no axe violation in the form at %i px', async (width) => {
    const page = await open(width, `${PATH}/novo`);
    await waitForForm(page);
    await expectUsable(page, 'empty form');

    await findSave(page).click();
    await page.locator('[aria-invalid="true"]').first().waitFor();
    await expectUsable(page, 'form with errors');

    await page.getByLabel('Nome da área').fill(LONG_NAME);
    await page.getByLabel('CEP inicial').fill('80420000');
    await page.getByLabel('CEP final').fill('80420999');
    await page.getByLabel('Taxa').fill('10,00');
    await page.getByLabel('Taxa').blur();
    await findSave(page).click();
    await findAlert(page).filter({ hasText: 'Batel' }).waitFor();
    await expectUsable(page, 'crossing range');
  });

  it.each(WIDTHS)('AREA-55 scrolls the table, and not the page, at %i px', async (width) => {
    const page = await open(width);
    const region = page.getByRole('region', { name: 'Áreas de entrega' });
    await region.waitFor();

    const { hidden, wider } = await region.evaluate((element) => ({
      hidden: element.scrollWidth - element.clientWidth,
      wider: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));

    expect(wider).toBe(0);
    // The table asks for 720 px, which only the widest window has.
    expect(hidden > 0).toBe(width < 1280);
  });

  it.each(WIDTHS)(
    'AREA-58 AREA-46 registers, turns on and tests with the keyboard at %i px',
    async (width) => {
      const page = await open(width);

      await tabTo(page, page.getByRole('link', { name: 'Nova área' }), STOPS);
      await page.keyboard.press('Enter');
      await page.getByRole('heading', { name: 'Nova área' }).waitFor();
      await waitForForm(page);
      await tabTo(page, page.getByLabel('Nome da área'), STOPS);
      await page.keyboard.type('Portão');
      await tabTo(page, page.getByLabel('CEP inicial'));
      await page.keyboard.type('81000000');
      await tabTo(page, page.getByLabel('CEP final'));
      await page.keyboard.type('81000999');
      await tabTo(page, page.getByLabel('Taxa'));
      await page.keyboard.type('12,00');
      await tabTo(page, findSave(page), STOPS, 'Shift+Tab');
      await page.keyboard.press('Enter');

      const added = findSwitch(page, 'Entrega em Portão');
      await added.waitFor();
      await tabTo(page, added, STOPS);
      await pressAndSave(page);
      expect(await added.getAttribute('aria-checked')).toBe('false');
      await pressAndSave(page);
      expect(await added.getAttribute('aria-checked')).toBe('true');
      await expectFocusOn(page, added);

      await tabTo(page, findCep(page), STOPS);
      await page.keyboard.type('81000500');
      const result = page.locator('[aria-live="polite"]').filter({ hasText: 'Atendemos' });
      await result.waitFor();
      expect(await result.innerText()).toContain('área Portão');
      await expectFocusOn(page, findCep(page));

      const pickup = findSwitch(page, 'Retirada na loja');
      await tabTo(page, pickup, STOPS);
      await page.keyboard.press('Space');
      await expect.poll(() => pickup.getAttribute('aria-checked')).toBe('false');
      await expectFocusOn(page, pickup);
      expect(api.pickup.isEnabled).toBe(false);
    },
  );
});

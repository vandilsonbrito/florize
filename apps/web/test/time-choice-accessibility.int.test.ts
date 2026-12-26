import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectFocusOn, expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { SLUG } from './fake-storefront';

// 320 px is the narrowest window of the project, below the narrowest one of the design.
const WIDTHS = [320, 390, 1280];
const STORE = `/loja/${SLUG}`;
const PATH = `${STORE}/horario`;
const CART_KEY = 'florize:cart:store-casa-jacinta';
const AVAILABILITY = `GET /api/v1/stores/${SLUG}/availability`;
const CART = JSON.stringify({
  version: 1,
  items: [
    {
      id: 'line-astromelias',
      productId: 'astromelias',
      name: 'Buquê de astromélias',
      quantity: 2,
      message: '',
      seenPriceCents: 18900,
    },
  ],
});
// Enough to cross the whole step.
const STOPS = 40;

describe('the choice of a time, from 320 to 1,280 px', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.stores.get(SLUG)!.pickupAddress = 'Rua das Camélias, 210';
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(width: number, path = PATH): Promise<Page> {
    const page = await browser.openPage({
      path,
      width,
      storageState: {
        cookies: [],
        origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value: CART }] }],
      },
    });
    pages.push(page);
    return page;
  }

  const findButton = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name, exact: true });
  const findDay = (page: Page, day: number) =>
    page
      .getByRole('group', { name: 'Dia' })
      .getByRole('button')
      .filter({ hasText: new RegExp(`\\b${day} de `) });
  const findSlot = (page: Page, hours: string) => findButton(page, new RegExp(`^${hours}`));
  const findCep = (page: Page) => page.getByLabel('CEP de quem vai receber');
  const findUse = (page: Page) => page.getByRole('link', { name: 'Usar este horário' });
  const findTitle = (page: Page, name: string) => page.getByRole('heading', { name });

  /** A fixed bar can cut its content without making the page wider. */
  async function expectNothingOutside(page: Page, state: string): Promise<void> {
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((element) => {
          const { left, right, width } = element.getBoundingClientRect();
          return width > 1 && (left < -0.5 || right > window.innerWidth + 0.5);
        })
        .map((element) => `${element.tagName}.${element.getAttribute('class')}`),
    );
    expect({ state, outside }).toEqual({ state, outside: [] });
  }

  async function expectFine(page: Page, state: string): Promise<void> {
    await expectUsable(page, state);
    await expectNothingOutside(page, state);
  }

  it.each(WIDTHS)('HORA-59 has no axe violation in the step at %i px', async (width) => {
    const page = await open(width);
    await findDay(page, 6).waitFor();
    await expectFine(page, 'times');

    await findCep(page).fill('80420000');
    await page.getByText('Batel, Curitiba.').waitFor();
    await expectFine(page, 'served CEP');

    await findCep(page).fill('01001000');
    await page.getByText('Não atendemos esta região.').waitFor();
    await expectFine(page, 'CEP not served');

    await findButton(page, 'Retirada').click();
    await page.getByText('Sem taxa.').waitFor();
    await expectFine(page, 'pickup');

    await findButton(page, 'Outra data').click();
    await findDay(page, 13).waitFor();
    await expectFine(page, 'another week');
  });

  it.each(WIDTHS)('HORA-59 has no axe violation in the failure at %i px', async (width) => {
    api.answer(`${AVAILABILITY}?quantity=2`, { status: 500 });
    const page = await open(width);
    await findTitle(page, 'Não conseguimos carregar os horários').waitFor();
    await expectFine(page, 'failure');
  });

  it.each(WIDTHS)('HORA-59 has no axe violation in the store page at %i px', async (width) => {
    const page = await open(width, STORE);
    await page.getByText('Próxima vaga').waitFor();
    await expectFine(page, 'store page');
  });

  it.each(WIDTHS)('HORA-33 chooses everything with the keyboard at %i px', async (width) => {
    const page = await open(width, STORE);
    await page.getByText('Próxima vaga').waitFor();
    await tabTo(page, page.getByRole('link', { name: 'Ver horários' }), STOPS);
    await page.keyboard.press('Enter');
    await findDay(page, 6).waitFor();

    const pickup = findButton(page, 'Retirada');
    await tabTo(page, pickup, STOPS);
    await page.keyboard.press('Enter');
    await expect.poll(() => pickup.getAttribute('aria-pressed')).toBe('true');
    await tabTo(page, findButton(page, 'Entrega'), STOPS, 'Shift+Tab');
    await page.keyboard.press('Space');
    await tabTo(page, findCep(page), STOPS);
    await page.keyboard.type('80420000');
    await page.getByText('Batel, Curitiba.').waitFor();

    await tabTo(page, findDay(page, 7), STOPS);
    await page.keyboard.press('Enter');
    await expectFocusOn(page, findDay(page, 7));
    await tabTo(page, findButton(page, 'Outra data'), STOPS);
    await page.keyboard.press('Enter');
    await findDay(page, 13).waitFor();
    await tabTo(page, findButton(page, 'Semana anterior'), STOPS);
    await page.keyboard.press('Enter');
    await findDay(page, 6).waitFor();
    await tabTo(page, findDay(page, 7), STOPS);
    await page.keyboard.press('Enter');

    const slot = findSlot(page, '14h às 16h');
    await tabTo(page, slot, STOPS);
    await page.keyboard.press('Space');
    await expect.poll(() => slot.getAttribute('aria-pressed')).toBe('true');
    await expectFocusOn(page, slot);

    await tabTo(page, findUse(page), STOPS);
    await page.keyboard.press('Enter');
    await page.waitForURL(`${browser.url}${STORE}/dados`);
    await findTitle(page, 'A etapa de dados ainda não está disponível').waitFor();
  });

  it.each(WIDTHS)('HORA-33 leaves the failure with the keyboard at %i px', async (width) => {
    api.answer(`${AVAILABILITY}?quantity=2`, { status: 500 });
    const page = await open(width);
    await findTitle(page, 'Não conseguimos carregar os horários').waitFor();
    api.followContractOn(`${AVAILABILITY}?quantity=2`);

    await tabTo(page, page.getByRole('link', { name: 'Falar com a loja' }), STOPS);
    await tabTo(page, findButton(page, 'Tentar de novo'), STOPS, 'Shift+Tab');
    await page.keyboard.press('Enter');

    await findDay(page, 6).waitFor();
  });
});

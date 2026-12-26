import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';

const PATH = '/painel/areas';
const SERVED = '80420500';
const NOT_SERVED = '81900000';
const BATEL = 'Atendemos: área Batel, com taxa de R$\u00a018,00.';
const WITH_PICKUP = 'Não atendemos esta região. O cliente verá a opção de retirar na loja.';
const WITHOUT_PICKUP = 'Não atendemos esta região.';
const FAILED = 'Não foi possível testar o CEP.';

const lookup = (cep: string) => `GET /api/v1/store/areas/lookup?cep=${cep}`;

describe('the CEP test', () => {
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

  async function open(width = 1280): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path: PATH, width });
    pages.push(page);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findCard = (page: Page) =>
    page
      .getByRole('main')
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Testar um CEP' }) });
  const findCep = (page: Page) => findCard(page).getByRole('textbox', { name: 'CEP' });
  const findResult = (page: Page) => findCard(page).locator('[aria-live="polite"]');
  const readResult = async (page: Page) => (await findResult(page).innerText()).trim();
  const waitForResult = (page: Page, text: string) =>
    expect.poll(() => readResult(page)).toBe(text);
  const switchTo = (page: Page, name: string) =>
    page.getByRole('main').getByRole('switch', { name }).click();

  /** Holds the answer of a CEP until `release`, which waits for the page to receive it. */
  function holdLookup(page: Page, cep: string) {
    let open = () => {};
    const after = new Promise<void>((resolve) => (open = resolve));
    const body = { isServed: true, areaName: 'Atrasada', feeCents: 100, isPickupOffered: true };
    api.answer(lookup(cep), { status: 200, body, after });
    return async () => {
      const arrival = page.waitForResponse((response) => response.url().endsWith(`cep=${cep}`));
      open();
      await (await arrival).finished();
      // Two frames, so that the page has drawn what it did with the answer.
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
    };
  }

  it('AREA-39 AREA-40 asks on the eighth number, and shows the area and the fee', async () => {
    const page = await open();

    await findCep(page).pressSequentially(SERVED);

    await waitForResult(page, BATEL);
    expect(api.received(lookup(SERVED))).toHaveLength(1);
    await expectUsable(page, 'served CEP');
  });

  it('AREA-41 offers the pickup for a CEP that is not served', async () => {
    const page = await open();

    await findCep(page).fill(NOT_SERVED);

    await waitForResult(page, WITH_PICKUP);
    await expectUsable(page, 'CEP not served');
  });

  it.each([
    ['off', { isEnabled: false, address: 'Rua das Camélias, 210' }],
    ['without address', { isEnabled: true, address: null }],
  ])('AREA-42 says nothing about a pickup that is %s', async (_case, pickup) => {
    api.pickup = pickup;
    const page = await open();

    await findCep(page).fill(NOT_SERVED);

    await waitForResult(page, WITHOUT_PICKUP);
  });

  it('AREA-43 shows nothing, and asks nothing, with less than 8 numbers', async () => {
    const page = await open();

    await findCep(page).pressSequentially('8042050');

    expect(await readResult(page)).toBe('');
    expect(api.requests.filter(({ route }) => route.includes('/lookup'))).toHaveLength(0);
  });

  it('AREA-43 removes the result when a number is deleted', async () => {
    const page = await open();
    await findCep(page).fill(SERVED);
    await waitForResult(page, BATEL);

    await findCep(page).press('Backspace');

    await waitForResult(page, '');
  });

  it('AREA-44 shows only the result of the last CEP, when the first answers later', async () => {
    const page = await open();
    const release = holdLookup(page, SERVED);
    await findCep(page).fill(SERVED);
    await expect.poll(() => api.received(lookup(SERVED))).toHaveLength(1);

    await findCep(page).fill(NOT_SERVED);
    await waitForResult(page, WITH_PICKUP);
    await release();

    expect(await readResult(page)).toBe(WITH_PICKUP);
  });

  it('AREA-79 shows no result of a CEP that lost a number on the way', async () => {
    const page = await open();
    const release = holdLookup(page, SERVED);
    await findCep(page).fill(SERVED);
    await expect.poll(() => api.received(lookup(SERVED))).toHaveLength(1);

    await findCep(page).press('Backspace');
    await release();

    expect(await readResult(page)).toBe('');
  });

  it.each([
    ['fails', { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } }],
    ['gets no answer', { status: 0, drop: true }],
  ])('AREA-45 says that the test %s, and tries again', async (_case, answer) => {
    api.answer(lookup(NOT_SERVED), answer);
    const page = await open();
    await findCep(page).fill(NOT_SERVED);
    await waitForResult(page, FAILED);
    await expectUsable(page, 'failed CEP test');

    api.followContractOn(lookup(NOT_SERVED));
    await findCard(page).getByRole('button', { name: 'Tentar de novo' }).click();

    await waitForResult(page, WITH_PICKUP);
    expect(await findCard(page).getByRole('button').count()).toBe(0);
  });

  it('AREA-46 announces the result without moving the focus', async () => {
    const page = await open();
    await findCep(page).pressSequentially(SERVED);

    await waitForResult(page, BATEL);

    expect(await findCep(page).evaluate((input) => input === document.activeElement)).toBe(true);
  });

  it('AREA-49 stays, with the pickup, when the store has no area', async () => {
    api.areas = [];

    const page = await open();

    await page.getByRole('heading', { name: 'Nenhuma área cadastrada' }).waitFor();
    await findCep(page).fill(NOT_SERVED);
    await waitForResult(page, WITH_PICKUP);
    expect(await page.getByRole('switch', { name: 'Retirada na loja' }).isVisible()).toBe(true);
  });

  it('AREA-78 asks again when an area is turned off and on', async () => {
    const page = await open();
    await findCep(page).fill(SERVED);
    await waitForResult(page, BATEL);

    await switchTo(page, 'Entrega em Batel');
    await waitForResult(page, WITH_PICKUP);
    await switchTo(page, 'Entrega em Batel');

    await waitForResult(page, BATEL);
  });

  it('AREA-78 asks again when the pickup is turned off', async () => {
    const page = await open();
    await findCep(page).fill(NOT_SERVED);
    await waitForResult(page, WITH_PICKUP);

    await switchTo(page, 'Retirada na loja');

    await waitForResult(page, WITHOUT_PICKUP);
  });

  it('AREA-58 works by keyboard in a narrow window', async () => {
    const page = await open(320);
    await findCep(page).focus();

    await page.keyboard.type(NOT_SERVED);

    await waitForResult(page, WITH_PICKUP);
    await expectUsable(page, 'narrow CEP test');
  });
});

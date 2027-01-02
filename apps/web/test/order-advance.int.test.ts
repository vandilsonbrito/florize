import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Order } from '../src/app/painel/pedidos/order';
import { expectUsable, tabTo } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { designDay, designOrder } from './fake-orders';

const DATE = '2027-05-07';
const LIST = `/painel/pedidos?data=${DATE}`;
const ONE = '/painel/pedidos/order-1042';
// 9h55 in the store, five minutes after the change of the other person.
const NOW = '2027-05-07T12:55:00Z';
const CHANGED_AT = '2027-05-07T12:50:00.000Z';
const postFor = (code: string) => `POST /api/v1/store/orders/order-${code}/status`;
const FAILURE = { status: 500, body: { code: 'INTERNAL_ERROR' } };
const NOT_APPLIED = 'Confira a internet e tente de novo.';
const STALE = 'Atualizamos a tela com a situação atual. Sua ação não foi aplicada.';

const conflict = {
  status: 409,
  body: {
    code: 'ORDER_CHANGED',
    message: 'Order changed',
    details: {
      version: 3,
      status: 'in_preparation',
      actorName: 'Júlio Peres',
      changedAt: CHANGED_AT,
    },
  },
};

/** The order of the design after someone else started it. */
const startedByJulio = (): Order => ({
  ...designOrder(),
  version: 3,
  status: 'in_preparation',
  history: [
    { status: 'in_preparation', at: CHANGED_AT, actorName: 'Júlio Peres' },
    ...designOrder().history,
  ],
});

describe('the advance of an order', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.dayOrders.set(DATE, designDay());
    api.orders.set('order-1042', designOrder());
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(path: string, options: PageOptions = {}) {
    const page = await browser.openPage({ ...SIGNED_IN, path, ...options });
    pages.push(page);
    return page;
  }

  /** With the clock stopped, time only passes once React answers to the page. */
  const waitForReact = (page: Page) =>
    page.evaluate(async () => {
      for (let turn = 0; turn < 5; turn += 1) {
        await new Promise((resolve) => {
          const { port1, port2 } = new MessageChannel();
          port1.onmessage = resolve;
          port2.postMessage(null);
        });
      }
    });

  const clean = (text: string) => text.replaceAll('\u00a0', ' ').replace(/\s+/g, ' ').trim();
  const read = async (page: Page) => clean(await page.getByRole('main').innerText());
  const findRow = (page: Page, code: string) =>
    page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: code }) });
  const findInRow = (page: Page, code: string, name: string) =>
    findRow(page, code).getByRole('button', { name, exact: true });
  const readActions = (page: Page, code: string) =>
    findRow(page, code).getByRole('button').allInnerTexts();
  const findButton = (page: Page, name: string) =>
    page.getByRole('main').getByRole('button', { name, exact: true });
  const findToast = (page: Page, text: string) =>
    page.getByRole('status').filter({ hasText: text });
  const bodiesOf = (route: string) => api.received(route).map(({ body }) => JSON.parse(body));

  it.each([
    ['PEDI-34', '1037', 'Iniciar preparo', 'in_preparation', 'Em preparo', ['Marcar pronto']],
    ['PEDI-35', '1036', 'Marcar pronto', 'ready', 'Pronto', ['Marcar saída']],
    ['PEDI-37', '1033', 'Entregar', 'completed', 'Concluído', []],
    ['PEDI-38', '1031', 'Concluir', 'completed', 'Concluído', []],
  ])(
    '%s PEDI-42 advances the order %s from the list with "%s"',
    async (_, code, label, status, badge, actions) => {
      const page = await open(LIST);
      await findInRow(page, code, label).waitFor();
      await page.evaluate(() => Object.assign(window, { isSamePage: true }));

      await findInRow(page, code, label).click();

      await findRow(page, code).getByText(badge, { exact: true }).waitFor();
      expect(await readActions(page, code)).toEqual(actions);
      expect(bodiesOf(postFor(code))).toEqual([{ version: 1, status }]);
      expect(await page.evaluate(() => 'isSamePage' in window)).toBe(true);
    },
  );

  it('PEDI-36 PEDI-49 sends the version that the last answer left on the screen', async () => {
    const page = await open(LIST);

    await findInRow(page, '1036', 'Marcar pronto').click();
    await findInRow(page, '1036', 'Marcar saída').click();

    await findInRow(page, '1036', 'Concluir').waitFor();
    expect(bodiesOf(postFor('1036'))).toEqual([
      { version: 1, status: 'ready' },
      { version: 2, status: 'out_for_delivery' },
    ]);
  });

  it('PEDI-42 keeps the counts and what there is to prepare up to date', async () => {
    const page = await open(LIST);

    await findInRow(page, '1036', 'Marcar pronto').click();

    await findButton(page, 'Prontos (2)').waitFor();
    expect(await read(page)).toContain('12 arranjos para preparar');
  });

  it('PEDI-39 offers no way out for delivery to an order for pickup', async () => {
    api.orders.set('order-1042', {
      ...designOrder(),
      status: 'ready',
      fulfillment: 'pickup',
      address: null,
    });

    const list = await open(LIST);
    await findInRow(list, '1033', 'Entregar').waitFor();
    expect(await readActions(list, '1033')).toEqual(['Entregar']);
    const one = await open(ONE);
    await findButton(one, 'Concluir pedido').waitFor();
    expect(await read(one)).not.toContain('Marcar saída');
  });

  it('PEDI-34 PEDI-35 PEDI-36 PEDI-38 advances the order step by step on its page', async () => {
    const page = await open(ONE);

    await findButton(page, 'Iniciar preparo').click();
    await findButton(page, 'Marcar como pronto').click();
    await findButton(page, 'Marcar saída para entrega').click();
    await findButton(page, 'Concluir pedido').click();

    await page.getByRole('main').getByText('Concluído', { exact: true }).waitFor();
    expect(bodiesOf(postFor('1042'))).toEqual([
      { version: 2, status: 'in_preparation' },
      { version: 3, status: 'ready' },
      { version: 4, status: 'out_for_delivery' },
      { version: 5, status: 'completed' },
    ]);
    expect(await read(page)).toContain('Preparo iniciado');
    expect(await page.getByRole('main').getByRole('button').count()).toBe(0);
  });

  it.each([
    ['the list', LIST, '1037'],
    ['the order', ONE, '1042'],
  ])('PEDI-44 sends one change for two touches on %s', async (_, path, code) => {
    let release = () => {};
    api.answer(postFor(code), { ...FAILURE, after: new Promise<void>((r) => (release = r)) });
    const page = await open(path);
    const button =
      path === LIST
        ? findRow(page, code).getByRole('button')
        : page.getByRole('main').getByRole('button');
    await button.waitFor();

    await button.dblclick();
    await button.click({ force: true });

    expect(await button.getAttribute('aria-busy')).toBe('true');
    release();
    await page.getByRole('alert').filter({ hasText: NOT_APPLIED }).waitFor();
    expect(api.received(postFor(code))).toHaveLength(1);
  });

  it.each([
    ['an error of the server', LIST, '1037', FAILURE],
    ['no connection', LIST, '1037', { status: 0, drop: true }],
    ['an error of the server', ONE, '1042', FAILURE],
    ['no connection', ONE, '1042', { status: 0, drop: true }],
  ])('PEDI-45 keeps the status after %s on %s', async (_, path, code, answer) => {
    api.answer(postFor(code), answer);
    const page = await open(path);
    const button = page.getByRole('button', { name: 'Iniciar preparo' }).first();
    await button.waitFor();

    await button.click();

    const alert = page.getByRole('alert').filter({ hasText: NOT_APPLIED });
    await alert.waitFor();
    expect(clean(await alert.innerText())).toContain(
      `A mudança no pedido ${code} não foi aplicada`,
    );
    expect(await read(page)).toContain('Confirmado');
    expect(await button.getAttribute('aria-busy')).toBeNull();
    expect(await findToast(page, 'em preparo').count()).toBe(0);
  });

  it('PEDI-51 shows who already changed the order, and asks for it again', async () => {
    api.answer(postFor('1042'), conflict);
    const page = await open(ONE, { clockStoppedAt: NOW });
    await waitForReact(page);
    api.orders.set('order-1042', startedByJulio());

    await findButton(page, 'Iniciar preparo').click();

    await page.getByText('Júlio já iniciou este preparo às 9h50').waitFor();
    const text = await read(page);
    expect(text).toContain(STALE);
    expect(text).toContain('Em preparo por Júlio Peres, 9h50');
    expect(api.received('GET /api/v1/store/orders/order-1042')).toHaveLength(2);
    await findButton(page, 'Marcar como pronto').waitFor();
    const steps = await page.getByRole('main').locator('ol li[class*="step"]').allInnerTexts();
    expect(steps.map(clean)).toEqual([
      'Confirmado qui., 6 de maio, 13h15',
      'Em preparo hoje, 9h50, por Júlio',
      'Pronto',
    ]);
  });

  it('PEDI-51 PEDI-49 sends the new version after the refusal, and then drops the notice', async () => {
    api.answer(postFor('1042'), conflict);
    const page = await open(ONE);
    await findButton(page, 'Iniciar preparo').waitFor();
    api.orders.set('order-1042', startedByJulio());
    await findButton(page, 'Iniciar preparo').click();
    await findButton(page, 'Marcar como pronto').waitFor();
    api.followContractOn(postFor('1042'));

    await findButton(page, 'Marcar como pronto').click();

    await findButton(page, 'Marcar saída para entrega').waitFor();
    expect(bodiesOf(postFor('1042')).at(-1)).toEqual({ version: 3, status: 'ready' });
    expect(await read(page)).not.toContain('já iniciou');
  });

  it('PEDI-52 updates the row and says who changed it', async () => {
    api.answer(postFor('1037'), conflict);
    const page = await open(LIST);

    await findInRow(page, '1037', 'Iniciar preparo').click();

    await page.getByText('Pedido 1037: Júlio já iniciou este preparo às 9h50').waitFor();
    expect(await read(page)).toContain(STALE);
    await findRow(page, '1037').getByText('Em preparo', { exact: true }).waitFor();
    expect(await readActions(page, '1037')).toEqual(['Marcar pronto']);
  });

  it.each([
    ['the list', LIST, '1037'],
    ['the order', ONE, '1042'],
  ])(
    'PEDI-98 confirms the change for 8 seconds, with no "Desfazer", on %s',
    async (_, path, code) => {
      const page = await open(path, { clockStoppedAt: NOW });
      await waitForReact(page);
      const button = page.getByRole('button', { name: 'Iniciar preparo' }).first();
      await button.waitFor();

      await button.click();

      const toast = findToast(page, `Pedido ${code} em preparo.`);
      await toast.waitFor();
      expect(await page.getByRole('button', { name: 'Desfazer' }).count()).toBe(0);
      await waitForReact(page);
      await page.clock.runFor(7_900);
      expect(await toast.count()).toBe(1);
      await page.clock.runFor(200);
      await toast.waitFor({ state: 'detached' });
    },
  );

  it.each([320, 390, 1280])('PEDI-51 PEDI-52 fits the notices at %i px', async (width) => {
    api.answer(postFor('1037'), conflict);
    api.answer(postFor('1042'), conflict);
    const list = await open(LIST, { width });
    await findInRow(list, '1037', 'Iniciar preparo').click();
    await list.getByText(STALE).waitFor();
    await expectUsable(list, 'list with the notice');

    const one = await open(ONE, { width });
    await findButton(one, 'Iniciar preparo').waitFor();
    api.orders.set('order-1042', startedByJulio());
    await findButton(one, 'Iniciar preparo').click();
    await one.getByText(STALE).waitFor();
    await expectUsable(one, 'order with the notice');
    await tabTo(one, findButton(one, 'Marcar como pronto'));
  });
});

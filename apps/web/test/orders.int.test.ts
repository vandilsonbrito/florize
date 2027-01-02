import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable, tabTo } from './accessibility';
import { startBrowser, type PageOptions, type TestBrowser } from './browser';
import { FakeApi, OWNER, SIGNED_IN, STAFF } from './fake-api';
import { dayOrder, designDay } from './fake-orders';

const DATE = '2027-05-07';
const EMPTY_DATE = '2027-05-11';
const ORDERS = '/api/v1/store/orders/days';
const askFor = (date: string, page = 1) => `GET ${ORDERS}/${date}?page=${page}&pageSize=100`;
const ERROR_TITLE = 'Não conseguimos atualizar os pedidos';
const NOTICE = 'Os pedidos aparecem aqui assim que são feitos.';
// 9h42 in the store.
const NOW = '2027-05-07T12:42:00Z';
const FAILURE = { status: 500, body: { code: 'INTERNAL_ERROR' } };

describe('the orders of a day', () => {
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
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(date: string | null = DATE, options: PageOptions = {}) {
    const path = date ? `/painel/pedidos?data=${date}` : '/painel/pedidos';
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
  const findDate = (page: Page, name: string) =>
    page.getByRole('heading', { level: 2, name: new RegExp(`^${name}$`, 'i') });
  const findRow = (page: Page, code: string) =>
    page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: code }) });
  const readRow = async (page: Page, code: string) => clean(await findRow(page, code).innerText());
  const findRefresh = (page: Page) => page.getByRole('button', { name: 'Atualizar' });
  const findRetry = (page: Page) => page.getByRole('button', { name: 'Tentar de novo' });
  const findError = (page: Page) => page.getByRole('heading', { name: ERROR_TITLE });
  const waitForList = (page: Page) => findRow(page, '1036').waitFor();

  it.each([
    ['Pacific/Kiritimati', 14],
    ['Pacific/Pago_Pago', -11],
  ])('PEDI-01 shows the current date of a store in %s', async (timezone, offset) => {
    api.person = { ...OWNER, store: { ...OWNER.store!, timezone } };
    const today = new Date(Date.now() + offset * 3_600_000).toISOString().slice(0, 10);

    await open(null);

    await expect.poll(() => api.received(askFor(today)).length).toBe(1);
  });

  it('PEDI-01 shows the date, when it was loaded and what there is to prepare', async () => {
    const page = await open(DATE, { clockStoppedAt: NOW });
    await waitForList(page);

    await findDate(page, 'Sexta, 7 de maio').waitFor();
    const text = await read(page);
    expect(text).toContain('Atualizado às 9h42');
    expect(text).toContain(
      '14 arranjos para preparar 6 Cravos rosa 3 Buquê de astromélias 2 Anêmonas ' +
        '1 Lavandas no vaso 1 Tulipas 1 Zínias do campo',
    );
  });

  it('PEDI-03 shows in each row what to assemble, for whom and where it stands', async () => {
    const page = await open();
    await waitForList(page);

    expect(await readRow(page, '1036')).toBe(
      '1036 2 Buquê de astromélias Com cartão Paulo Reis Entrega, Centro Em preparo Marcar pronto',
    );
    expect(await readRow(page, '1033')).toBe(
      '1033 2 Zínias do campo Marcos Tanaka Retirada Pronto Entregar',
    );
    expect(await readRow(page, '1042')).toBe(
      '1042 2 Buquê de astromélias Zínias do campo Com cartão Célia Nogueira Entrega, Batel Confirmado Iniciar preparo',
    );
  });

  it('PEDI-04 shows in each time the taken vacancies and the capacity', async () => {
    const page = await open();
    await waitForList(page);

    const times = await page.getByRole('heading', { level: 3 }).allInnerTexts();
    expect(times.map(clean)).toEqual(['8h às 10h', '10h às 12h', '14h às 16h', '16h às 18h']);
    const readTime = async (name: string) =>
      clean(await page.getByRole('region', { name, exact: true }).locator('header').innerText());
    expect(await readTime('8h às 10h')).toBe('8h às 10h 6 de 6 vagas ocupadas Esgotado');
    expect(await readTime('10h às 12h')).toBe('10h às 12h 7 de 10 vagas ocupadas');
  });

  it('PEDI-91 does not list the cancelled and the expired', async () => {
    const [first] = designDay();
    api.dayOrders.set(DATE, [
      ...designDay(),
      { ...first!, id: 'order-2000', code: '2000', status: 'cancelled' },
      { ...first!, id: 'order-2001', code: '2001', status: 'expired' },
    ]);

    const page = await open();
    await waitForList(page);

    expect(await findRow(page, '2000').count()).toBe(0);
    expect(await findRow(page, '2001').count()).toBe(0);
  });

  it('PEDI-08 says until when an unpaid order is reserved, with no button', async () => {
    const page = await open();
    await waitForList(page);

    expect(await readRow(page, '1043')).toContain('Aguardando pagamento Reservado até 9h55');
    expect(await findRow(page, '1043').getByRole('button').count()).toBe(0);
  });

  it('PEDI-10 asks again on "Atualizar" and changes the hour', async () => {
    const page = await open(DATE, { clockStoppedAt: NOW });
    await waitForReact(page);
    await waitForList(page);
    api.dayOrders.set(DATE, [
      dayOrder({
        code: '1050',
        status: 'confirmed',
        slot: designDay()[0]!.slot,
        recipient: ['Nina Castro'],
        items: [['Tulipas', 1]],
      }),
    ]);
    await page.clock.runFor('03:00');

    await findRefresh(page).click();

    await findRow(page, '1050').waitFor();
    expect(await findRow(page, '1036').count()).toBe(0);
    expect(await read(page)).toContain('Atualizado às 9h45');
    expect(api.received(askFor(DATE))).toHaveLength(2);
  });

  it('PEDI-15 loads every block, with no button of page', async () => {
    const [first] = designDay();
    const many = Array.from({ length: 101 }, (_, index) => {
      const code = String(3000 + index);
      return { ...first!, id: `order-${code}`, code };
    });
    api.dayOrders.set(DATE, many);

    const page = await open();

    await findRow(page, '3100').waitFor();
    expect(await page.getByRole('rowheader').count()).toBe(101);
    expect(api.received(askFor(DATE, 2))).toHaveLength(1);
    expect(await page.getByRole('navigation', { name: /página/i }).count()).toBe(0);
  });

  it('PEDI-17 PEDI-95 says that there is no order and how many vacancies are free', async () => {
    const page = await open(EMPTY_DATE);

    await page.getByRole('heading', { name: 'Nenhum pedido para terça, 11 de maio' }).waitFor();
    expect(await read(page)).toContain(`Há 28 vagas abertas neste dia. ${NOTICE}`);
    expect(await page.getByRole('table').count()).toBe(0);
  });

  it('PEDI-17 leaves the blocked times out of the free vacancies', async () => {
    api.schedule.records[`${EMPTY_DATE} window-2-0800`] = {
      capacity: 6,
      reserved: 0,
      isBlocked: true,
    };
    api.schedule.records[`${EMPTY_DATE} window-2-1000`] = {
      capacity: 10,
      reserved: 9,
      isBlocked: false,
    };

    const page = await open(EMPTY_DATE);

    await page.getByRole('link', { name: 'Ver agenda' }).waitFor();
    // 1 of ten to twelve, 8 and 4.
    expect(await read(page)).toContain('Há 13 vagas abertas neste dia.');
  });

  it.each([
    ['already passed', '2026-12-22', () => {}],
    ['is closed', EMPTY_DATE, () => (api.schedule.closures[EMPTY_DATE] = null)],
    // A monday, on which the store has no time.
    ['has no open vacancy', '2027-05-10', () => {}],
  ])('PEDI-96 does not speak of vacancies when the date %s', async (_, date, arrange) => {
    arrange();

    const page = await open(date);

    await page.getByRole('link', { name: 'Ver agenda' }).waitFor();
    const text = await read(page);
    expect(text).toContain(NOTICE);
    expect(text).not.toContain('vaga');
  });

  it('PEDI-18 opens the date in the agenda', async () => {
    const page = await open(EMPTY_DATE);

    await page.getByRole('link', { name: 'Ver agenda' }).click();

    await page.waitForURL(`${browser.url}/painel/agenda?data=${EMPTY_DATE}`);
    await page.getByRole('tab', { name: 'Por data', selected: true }).waitFor();
  });

  it('PEDI-19 says since when the orders may be old after a search that failed', async () => {
    const page = await open(DATE, { clockStoppedAt: NOW });
    await waitForReact(page);
    await waitForList(page);
    api.answer(askFor(DATE), FAILURE);
    await page.clock.runFor('03:00');

    await findRefresh(page).click();

    await findError(page).waitFor();
    expect(await read(page)).toContain(
      'Os dados podem estar desatualizados desde 9h42. Confira a internet e tente de novo.',
    );
    expect(await page.getByRole('table').count()).toBe(0);
  });

  it('PEDI-20 gives no hour when the first search fails', async () => {
    api.answer(askFor(DATE), FAILURE);

    const page = await open();

    await findError(page).waitFor();
    const text = await read(page);
    expect(text).toContain('Confira a internet e tente de novo.');
    expect(text).not.toContain('desatualizados');
  });

  it('PEDI-21 asks for the same date on "Tentar de novo"', async () => {
    api.answer(askFor(DATE), FAILURE);
    const page = await open();
    await findError(page).waitFor();
    api.followContractOn(askFor(DATE));

    await findRetry(page).click();

    await waitForList(page);
    expect(api.received(askFor(DATE))).toHaveLength(2);
  });

  it('PEDI-22 shows that it is loading while it asks', async () => {
    let release = () => {};
    api.answer(askFor(DATE), { ...FAILURE, after: new Promise((resolve) => (release = resolve)) });

    const page = await open();

    const loading = page.getByRole('status').filter({ hasText: 'Carregando pedidos' });
    await loading.waitFor();
    release();
    await findError(page).waitFor();
    expect(await loading.count()).toBe(0);
  });

  it('PEDI-88 shows no total when one of the blocks fails', async () => {
    const [first] = designDay();
    api.dayOrders.set(
      DATE,
      Array.from({ length: 101 }, (_, index) => ({
        ...first!,
        id: `order-${index}`,
        status: 'confirmed' as const,
      })),
    );
    api.answer(askFor(DATE, 2), FAILURE);

    const page = await open();

    await findError(page).waitFor();
    await findRetry(page).waitFor();
    expect(await read(page)).not.toContain('para preparar');
    expect(await page.getByRole('table').count()).toBe(0);
  });

  it('PEDI-89 breaks a long name instead of cutting it', async () => {
    const long = 'Girassolíssimo'.repeat(6);
    const [first] = designDay();
    api.dayOrders.set(DATE, [
      {
        ...first!,
        recipientName: long,
        neighborhood: long,
        items: [{ productId: 'p', productName: long, quantity: 1, hasMessage: false }],
      },
    ]);

    const page = await open(DATE, { width: 1280 });

    await findRow(page, first!.code).waitFor();
    const isCut = await page
      .getByRole('main')
      .locator('*')
      .evaluateAll((elements) =>
        elements.some(
          (element) => element.clientWidth > 1 && element.scrollWidth > element.clientWidth + 1,
        ),
      );
    expect(isCut).toBe(false);
    expect(await readRow(page, first!.code)).toContain(`Entrega, ${long}`);
  });

  const findLink = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
  const findFilter = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const listCodes = (page: Page) => page.getByRole('rowheader').allInnerTexts();

  it('PEDI-09 shows the day before, the day after and today, kept in the address', async () => {
    const page = await open();
    await waitForList(page);

    await findLink(page, 'Próximo dia').click();
    await findDate(page, 'Sábado, 8 de maio').waitFor();
    expect(page.url()).toBe(`${browser.url}/painel/pedidos?data=2027-05-08`);
    await findLink(page, 'Dia anterior').click();
    await waitForList(page);
    await findLink(page, 'Dia anterior').click();
    await findDate(page, 'Quinta, 6 de maio').waitFor();
    expect(page.url()).toBe(`${browser.url}/painel/pedidos?data=2027-05-06`);

    await findLink(page, 'Hoje').click();

    await page.waitForURL(`${browser.url}/painel/pedidos`);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: OWNER.store!.timezone }).format();
    await expect.poll(() => api.received(askFor(today)).length).toBe(1);
  });

  it('PEDI-09 ignores the late answer of another date', async () => {
    let release = () => {};
    const [first] = designDay();
    api.answer(askFor('2027-05-08'), {
      status: 200,
      body: { items: [{ ...first!, code: '7777' }], page: 1, pageSize: 100, totalItems: 1 },
      after: new Promise<void>((resolve) => (release = resolve)),
    });
    api.dayOrders.set('2027-05-09', [{ ...first!, code: '9999' }]);
    const page = await open();
    await waitForList(page);
    await findLink(page, 'Próximo dia').click();
    await findDate(page, 'Sábado, 8 de maio').waitFor();
    await findLink(page, 'Próximo dia').click();
    await findRow(page, '9999').waitFor();

    const late = page.waitForResponse((response) => response.url().includes('days/2027-05-08'), {
      timeout: 2_000,
    });
    release();
    // The screen that asked is gone, so the browser may drop the answer instead of taking it.
    await late.catch(() => undefined);
    await waitForReact(page);

    expect(await listCodes(page)).toEqual(['9999']);
    await findDate(page, 'Domingo, 9 de maio').waitFor();
  });

  it('PEDI-11 shows only the orders of one situation at a time', async () => {
    const page = await open();
    await waitForList(page);
    expect(await findFilter(page, 'Todos (11)').getAttribute('aria-pressed')).toBe('true');

    await findFilter(page, 'Prontos (1)').click();
    expect(await listCodes(page)).toEqual(['1033']);
    await findFilter(page, 'Concluídos (1)').click();

    expect(await listCodes(page)).toEqual(['1034']);
    const pressed = page.getByRole('button', { pressed: true });
    expect(await pressed.allInnerTexts()).toEqual(['Concluídos (1)']);
    // What there is to prepare is of the whole date.
    expect(await read(page)).toContain('14 arranjos para preparar');
  });

  it('PEDI-13 says that no order is in the situation and keeps the filters', async () => {
    api.dayOrders.set(DATE, [designDay()[0]!]);
    const page = await open();
    await findRow(page, '1031').waitFor();

    await findFilter(page, 'Prontos (0)').click();

    await page.getByText('Não há pedidos nessa situação.').waitFor();
    expect(await page.getByRole('table').count()).toBe(0);
    await findFilter(page, 'Todos (1)').click();
    await findRow(page, '1031').waitFor();
  });

  it('PEDI-16 opens the order from its number', async () => {
    const page = await open();
    await waitForList(page);

    await findLink(page, '1036').click();

    await page.waitForURL(`${browser.url}/painel/pedidos/order-1036`);
  });

  it('PEDI-01 shows the orders to the staff too', async () => {
    api.person = STAFF;

    const page = await open();

    await waitForList(page);
  });

  it.each([320, 390, 1280])('PEDI-01 fits the list and its states at %i px', async (width) => {
    const page = await open(DATE, { width });
    await waitForList(page);
    await expectUsable(page, 'list');
    await tabTo(page, findRefresh(page));

    api.answer(askFor(DATE), FAILURE);
    await page.keyboard.press('Enter');
    await findError(page).waitFor();
    await expectUsable(page, 'error');
    await tabTo(page, findRetry(page));

    await page.goto(`${browser.url}/painel/pedidos?data=${EMPTY_DATE}`);
    await page.getByRole('link', { name: 'Ver agenda' }).waitFor();
    await expectUsable(page, 'empty');
  });
});

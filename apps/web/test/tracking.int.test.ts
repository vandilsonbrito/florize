import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Tracking } from '../src/app/pedido/[token]/read-tracking';
import { expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { awayFromUtc, ORDER_TOKEN, PAYMENT, TRACKING } from './fake-orders';

const PATH = `/pedido/${ORDER_TOKEN}`;
const ROUTE = `GET /api/v1/order-links/${ORDER_TOKEN}`;
const FAILED = 'Não conseguimos carregar seu pedido';
const NOTICE = 'Algo mudou? Fale com a loja antes de sair para entrega.';
const TALK = 'Falar com a loja';
const MESSAGE = encodeURIComponent('Olá! Quero falar sobre o pedido 1042.');

const PICKUP: Partial<Tracking> = {
  fulfillment: 'pickup',
  neighborhood: null,
  deliveryFeeCents: 0,
  totalCents: 30800,
  store: { ...TRACKING.store, pickupAddress: 'Rua das Camélias, 210' },
};

describe('the page of an order', () => {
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

  async function open(width = 390, path = PATH) {
    const page = await browser.openPage({ path, width });
    pages.push(page);
    return page;
  }

  const change = (order: Partial<Tracking>) =>
    api.trackings.set(ORDER_TOKEN, { ...TRACKING, ...order });
  const clean = (text: string) => text.replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');
  const read = async (page: Page) => clean(await page.getByRole('main').innerText());
  const steps = (page: Page) => page.getByRole('main').locator('ol > li');
  const findTalk = (page: Page) => page.getByRole('link', { name: TALK });
  const findRetry = (page: Page) => page.getByRole('button', { name: 'Tentar de novo' });

  it('ACOM-01 shows the delivery being made as in the design', async () => {
    const page = await open();

    const title = page.getByRole('heading', { level: 1, name: 'Estamos montando seus arranjos' });
    expect(await title.count()).toBe(1);
    expect(await page.getByRole('img', { name: 'Florize' }).count()).toBe(1);
    const text = await read(page);
    expect(text).toContain('Em preparo');
    expect(text).toContain('A entrega sai para chegar sexta, 7 de maio, entre 10h e 12h.');
    expect(text).toContain('Entrega para Célia Nogueira, no Batel');
    expect(text).toMatch(/Total pago\s+R\$ 326,00/);
    for (const name of ['Pedido 1042', 'O que vai']) {
      expect(await page.getByRole('heading', { level: 2, name }).count()).toBe(1);
    }
    expect(text.indexOf('Pedido 1042')).toBeLessThan(text.indexOf('O que vai'));
  });

  it.each([
    ['confirmed', 'Confirmado'],
    ['ready', 'Pronto'],
    ['out_for_delivery', 'Saiu para entrega'],
    ['completed', 'Concluído'],
  ] as const)('ACOM-02 shows an order that is %s', async (status, badge) => {
    change({ status });

    const page = await open();

    const text = await read(page);
    expect(await page.getByRole('main').getByText(badge, { exact: true }).count()).toBeGreaterThan(
      0,
    );
    for (const part of [
      'Pedido 1042',
      'sexta, 7 de maio, entre 10h e 12h',
      'Buquê de astromélias',
      'Zínias do campo',
      'R$ 326,00',
    ]) {
      expect(text).toContain(part);
    }
  });

  it('ACOM-05 dates the steps that happened, in the time zone of the store', async () => {
    change({ store: { ...TRACKING.store, timezone: 'America/Manaus' } });

    const page = await open();

    expect((await steps(page).allInnerTexts()).map(clean)).toEqual([
      'Pagamento confirmado\nqui., 6 de maio, 12h15',
      'Em preparo\nsex., 7 de maio, 8h50',
      'Pronto',
      'Saiu para entrega',
      'Entregue',
    ]);
  });

  it('ACOM-39 says "hoje" by the date of the store, not by the one of the server', async () => {
    const { timezone, today } = awayFromUtc();
    change({ date: today, store: { ...TRACKING.store, timezone } });

    const page = await open();

    expect(await read(page)).toContain('A entrega sai para chegar hoje, entre 10h e 12h.');
  });

  it('ACOM-06 marks only the current step', async () => {
    const page = await open();

    const current = page.locator('[aria-current="step"]');
    expect(await current.count()).toBe(1);
    expect(await current.innerText()).toContain('Em preparo');
  });

  it('ACOM-07 says who gets it and in which neighborhood, and nothing else of the address', async () => {
    const page = await open();

    const line = page.getByText('Entrega para');
    expect(await line.innerText()).toBe('Entrega para Célia Nogueira, no Batel');
  });

  it('ACOM-08 shows where to collect a pickup', async () => {
    change(PICKUP);

    const page = await open();

    const text = await read(page);
    expect(text).toContain('Retirada: Rua das Camélias, 210');
    expect(text).not.toContain('Entrega para');
    expect(text).not.toContain(NOTICE);
  });

  it('ACOM-08 leaves the line out when the store has no address anymore', async () => {
    change({ ...PICKUP, store: { ...TRACKING.store, pickupAddress: null } });

    const page = await open();

    expect(await read(page)).not.toContain('Retirada:');
  });

  it.each([
    [false, 'Com cartão para Célia'],
    [true, 'Com cartão'],
  ])(
    'ACOM-09 says that an item has a card, when the buyer is the recipient: %s',
    async (isBuyerRecipient, line) => {
      change({ isBuyerRecipient });

      const page = await open();

      expect(await page.getByText('Com cartão').allInnerTexts()).toEqual([line]);
    },
  );

  it('ACOM-10 writes the quantity beside the name of what comes more than once', async () => {
    const [first, second] = TRACKING.items;
    change({ items: [{ ...first!, quantity: 3 }, second!] });

    const page = await open();

    const text = await read(page);
    expect(text).toContain('3 × Buquê de astromélias');
    expect(text).not.toContain('1 × Zínias');
  });

  it('ACOM-37 keeps the name and a blank space for an item without a photo', async () => {
    const page = await open();

    const item = page.getByRole('listitem').filter({ hasText: 'Zínias do campo' });
    expect(await item.getByRole('img').count()).toBe(0);
    const space = await item.locator('[aria-hidden="true"]').first().boundingBox();
    expect(space).toMatchObject({ width: 64, height: 80 });
  });

  it.each(['pending_payment', 'expired'] as const)(
    'ACOM-13 takes an order that is %s to the page of the payment',
    async (status) => {
      change({ status });
      api.payments.set(ORDER_TOKEN, { ...PAYMENT, status });

      const page = await open();

      expect(page.url()).toBe(`${browser.url}/loja/casa-jacinta/pagamento/${ORDER_TOKEN}`);
    },
  );

  it.each([
    ['does not exist', 'token-of-no-order', 1],
    ['is cut short', ORDER_TOKEN.slice(0, -1), 1],
    ['is out of the format', 'token.of.the.order', 0],
  ])('ACOM-14 answers 404 to a link that %s', async (_, token, asked) => {
    const response = await fetch(`${browser.url}/pedido/${token}`);
    expect(response.status).toBe(404);
    expect(api.requests.filter(({ route }) => route.includes('order-links'))).toHaveLength(asked);

    const page = await open(390, `/pedido/${token}`);
    expect(await page.getByRole('heading', { name: 'Página não encontrada' }).count()).toBe(1);
    await expect.poll(() => page.title()).toBe('Página não encontrada');
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/pedido|Casa Jacinta/i);
  });

  it('ACOM-16 asks the search engines to leave the page out', async () => {
    const page = await open();

    const robots = page.locator('meta[name="robots"]');
    await expect.poll(() => robots.first().getAttribute('content')).toContain('noindex');
  });

  it('ACOM-17 sends the page with the rule that omits where one came from', async () => {
    const response = await fetch(`${browser.url}${PATH}`);

    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
  });

  it.each([
    ['fails on the server', { status: 500, body: { code: 'INTERNAL_ERROR' } }],
    ['gets no answer', { status: 0, drop: true }],
  ])('ACOM-19 offers to try again when the search %s', async (_, answer) => {
    api.answer(ROUTE, answer);
    const page = await open();

    expect(await page.getByRole('heading', { name: FAILED }).count()).toBe(1);
    api.followContractOn(ROUTE);
    await findRetry(page).click();

    await page.getByRole('heading', { name: 'Estamos montando seus arranjos' }).waitFor();
  });

  it('ACOM-20 shows that it is loading while it tries again', async () => {
    api.answer(ROUTE, { status: 500, body: {} });
    const page = await open();
    let release = () => {};
    api.hold = new Promise((resolve) => (release = resolve));

    await findRetry(page).click();

    await page.getByRole('status').filter({ hasText: 'Carregando seu pedido' }).waitFor();
    release();
    await page.getByRole('heading', { name: FAILED }).waitFor();
  });

  it('ACOM-21 keeps the page in a central column of 560 px', async () => {
    const page = await open(1280);

    const box = (await page.getByRole('main').boundingBox())!;

    expect(box.width).toBe(560);
    expect(box.x).toBe(((await page.evaluate(() => document.body.clientWidth)) - 560) / 2);
  });

  it('ACOM-22 opens a conversation with the store, with the number of the order', async () => {
    const page = await open();

    expect(await findTalk(page).getAttribute('href')).toBe(
      `https://wa.me/5541900000210?text=${MESSAGE}`,
    );
  });

  it.each(['confirmed', 'in_preparation', 'ready', 'out_for_delivery', 'completed'] as const)(
    'ACOM-24 keeps the way to talk to the store on an order that is %s',
    async (status) => {
      change({ status });

      const page = await open();

      expect(await findTalk(page).count()).toBe(1);
    },
  );

  it('ACOM-24 hides the way to talk, and the notice, when the store has no phone', async () => {
    change({ store: { ...TRACKING.store, phone: null } });

    const page = await open();

    expect(await findTalk(page).count()).toBe(0);
    expect(await read(page)).not.toContain(NOTICE);
  });

  it('ACOM-25 uses the new phone of the store on the next opening', async () => {
    const page = await open();
    change({ store: { ...TRACKING.store, phone: '41988887777' } });

    await page.reload();

    expect(await findTalk(page).getAttribute('href')).toContain('wa.me/5541988887777?');
  });

  it('ACOM-40 says the name of the store', async () => {
    const page = await open();

    expect(await page.getByText('Casa Jacinta', { exact: true }).count()).toBe(1);
  });

  it.each([320, 390, 1280])('ACOM-21 fits the order at %i px', async (width) => {
    change({
      recipientName: 'Maria Aparecida dos Santos Albuquerque Figueiredo',
      store: { ...TRACKING.store, name: 'Floricultura Jardim das Acácias do Alto da Glória' },
    });
    const page = await open(width);

    await expectUsable(page, 'tracking');
    await tabTo(page, findTalk(page));
  });
});

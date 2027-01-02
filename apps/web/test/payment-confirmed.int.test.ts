import type { Page, Route } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { CART, DELIVERY, KEYS, STORE, TYPED } from './checkout-visit';
import { FakeApi } from './fake-api';
import { awayFromUtc, ORDER_TOKEN, PAYMENT, TRACKING } from './fake-orders';

const PATH = `${STORE}/pagamento/${ORDER_TOKEN}`;
const ROUTE = `GET /api/v1/order-links/${ORDER_TOKEN}/payment`;
const SIMULATE = `POST /api/v1/order-links/${ORDER_TOKEN}/simulated-payment`;
const CONFIRMED = { ...PAYMENT, status: 'confirmed' as const };
const BUTTON = 'Simular pagamento aprovado';
const TITLE = 'As flores de Célia estão garantidas.';
const REFUSED = 'Não foi possível simular o pagamento';
const NOTICE = 'Pagamento simulado. Nada foi cobrado.';
const PURCHASE_KEY = 'florize:purchase-key:store-casa-jacinta';
const NOW = '2027-05-06T16:12:00Z';

describe('the simulated payment', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.trackings.set(ORDER_TOKEN, { ...TRACKING, status: 'confirmed' });
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(width = 390, clockStoppedAt?: string) {
    const page = await browser.openPage({ path: PATH, width, clockStoppedAt });
    pages.push(page);
    if (clockStoppedAt) await waitForReact(page);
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

  /** What the tab that bought still has: the cart, the chosen time, the data and the key. */
  async function keepPurchase(page: Page) {
    await page.evaluate(
      ({ local, session }) => {
        local.forEach(([key, text]) => localStorage.setItem(key!, text!));
        session.forEach(([key, text]) => sessionStorage.setItem(key!, text!));
      },
      {
        local: [[KEYS.cart, JSON.stringify({ version: 1, items: CART })]],
        session: [
          [KEYS.choice, JSON.stringify(DELIVERY)],
          [KEYS.customer, JSON.stringify(TYPED)],
          [PURCHASE_KEY, JSON.stringify({ key: 'a-key', content: '{}' })],
        ],
      },
    );
  }

  const readKept = (page: Page) =>
    page.evaluate(
      ([cart, choice, customer, key]) => ({
        cart: localStorage.getItem(cart!),
        choice: sessionStorage.getItem(choice!),
        customer: sessionStorage.getItem(customer!),
        key: sessionStorage.getItem(key!),
      }),
      [KEYS.cart, KEYS.choice, KEYS.customer, PURCHASE_KEY],
    );

  const confirm = () => api.payments.set(ORDER_TOKEN, { ...CONFIRMED });
  const findButton = (page: Page) => page.getByRole('button', { name: BUTTON });
  const findTitle = (page: Page) => page.getByRole('heading', { name: TITLE });
  const read = async (page: Page) =>
    (await page.getByRole('main').innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');

  it('PEDI-105 offers to approve the payment that waits in the simulation', async () => {
    const page = await open();

    await findButton(page).click();

    await findTitle(page).waitFor();
    expect(api.received(SIMULATE)).toHaveLength(1);
  });

  it.each([
    ['is not simulated', { isSimulated: false }],
    ['has no page of payment', { paymentEndsAt: null }],
    ['has its time over', { serverNow: '2027-05-06T16:27:00.000Z' }],
  ])('PEDI-105 does not offer it when the payment %s', async (_, change) => {
    api.payments.set(ORDER_TOKEN, { ...PAYMENT, ...change });
    const page = await open(390, NOW);
    await page.getByRole('heading', { name: 'Aguardando o pagamento' }).waitFor();

    await expect.poll(() => findButton(page).count()).toBe(0);
  });

  it('PEDI-105 takes the button away when the time to pay ends', async () => {
    const page = await open(390, NOW);
    await findButton(page).waitFor();

    await page.clock.runFor('15:01');

    await expect.poll(() => findButton(page).count()).toBe(0);
  });

  it('PEDI-105 sends one approval for two taps', async () => {
    const page = await open();
    let release = () => {};
    api.hold = new Promise((resolve) => (release = resolve));

    await findButton(page).click();
    // Forced, because the button says that it is busy.
    await page.getByRole('button', { name: 'Simulando' }).click({ force: true });
    release();

    await findTitle(page).waitFor();
    expect(api.received(SIMULATE)).toHaveLength(1);
  });

  const changeOrder = (order: Partial<typeof TRACKING>) =>
    api.trackings.set(ORDER_TOKEN, { ...TRACKING, status: 'confirmed', ...order });

  it('ACOM-48 shows the confirmed order as in the design', async () => {
    confirm();
    const page = await open();

    await findTitle(page).waitFor();
    const text = await read(page);
    expect(await page.getByRole('banner').innerText()).toBe('Casa Jacinta');
    for (const part of [
      'Entregamos na sexta, 7 de maio, entre 10h e 12h.',
      'Confirmado',
      'Pedido 1042',
      '2 arranjos para Célia',
      'sex., 7 de maio, das 10h às 12h',
      'Enviamos o link do pedido para ra•••@exemplo.com.',
    ]) {
      expect(text).toContain(part);
    }
    expect(text).toMatch(/2 arranjos\s+R\$ 308,00\s+Entrega\s+R\$ 18,00\s+Total pago\s+R\$ 326,00/);
    expect(await findButton(page).count()).toBe(0);
    expect(await page.getByRole('timer').count()).toBe(0);
    expect(await page.getByRole('link', { name: 'Voltar', exact: true }).count()).toBe(0);
  });

  it('ACOM-48 counts every unit and leaves out who bought for themselves', async () => {
    confirm();
    const [first, second] = TRACKING.items;
    changeOrder({ isBuyerRecipient: true, items: [{ ...first!, quantity: 2 }, second!] });
    const page = await open();

    await page.getByRole('heading', { name: 'Suas flores estão garantidas.' }).waitFor();
    const text = await read(page);
    expect(text).toContain('3 arranjos');
    expect(text).not.toContain('arranjos para');
  });

  it('ACOM-39 says "hoje" by the date of the store, in the sentence and in the summary', async () => {
    const { timezone, today } = awayFromUtc();
    api.payments.set(ORDER_TOKEN, { ...CONFIRMED, store: { ...PAYMENT.store, timezone } });
    changeOrder({ date: today, store: { ...TRACKING.store, timezone } });
    const page = await open();

    await findTitle(page).waitFor();
    const text = await read(page);
    expect(text).toContain('Entregamos hoje, entre 10h e 12h.');
    expect(text).toContain('hoje, das 10h às 12h');
  });

  it.each([
    [1280, 'beside'],
    [390, 'below'],
  ])('MARC-68 MARC-69 shows the order %s px wide, its summary %s', async (width, where) => {
    confirm();
    const page = await open(width);

    await findTitle(page).waitFor();
    const title = (await findTitle(page).boundingBox())!;
    const summary = (await page.getByRole('heading', { name: 'Pedido 1042' }).boundingBox())!;
    const follow = (await page.getByRole('link', { name: 'Acompanhar pedido' }).boundingBox())!;
    if (where === 'beside') expect(summary.x).toBeGreaterThan(title.x + title.width);
    else expect(summary.y).toBeGreaterThan(follow.y);
  });

  it('MARC-70 shows the name of the store without a link, a menu or a way back', async () => {
    confirm();
    const page = await open();

    await findTitle(page).waitFor();

    const header = page.getByRole('banner');
    expect(await header.innerText()).toBe('Casa Jacinta');
    expect(await header.getByRole('link').count()).toBe(0);
  });

  it('ACOM-49 shows the day, the time and the address of a pickup, without a fee', async () => {
    confirm();
    changeOrder({
      fulfillment: 'pickup',
      neighborhood: null,
      deliveryFeeCents: 0,
      totalCents: 30800,
      store: { ...TRACKING.store, pickupAddress: 'Rua das Camélias, 210' },
    });
    const page = await open();

    await findTitle(page).waitFor();
    const text = await read(page);
    expect(text).toContain('Retire na sexta, 7 de maio, entre 10h e 12h.');
    expect(text).toContain('Retirada: Rua das Camélias, 210');
    expect(text).not.toMatch(/Entrega\s+R\$/);
  });

  it('ACOM-08 leaves the address of a pickup out when the store has none', async () => {
    confirm();
    changeOrder({ fulfillment: 'pickup', neighborhood: null });
    const page = await open();

    await findTitle(page).waitFor();
    expect(await read(page)).not.toContain('Retirada:');
  });

  it('ACOM-50 takes the buyer to the page of the same order', async () => {
    confirm();
    const page = await open();

    await page.getByRole('link', { name: 'Acompanhar pedido' }).click();

    await page.waitForURL(`${browser.url}/pedido/${ORDER_TOKEN}`);
  });

  it('ACOM-51 takes the buyer back to the store', async () => {
    confirm();
    const page = await open();

    await page.getByRole('link', { name: 'Voltar para a loja' }).click();

    await page.waitForURL(`${browser.url}${STORE}`);
  });

  it.each(['in_preparation', 'ready', 'out_for_delivery', 'completed'] as const)(
    'ACOM-52 takes an order that is %s to its page',
    async (status) => {
      api.payments.set(ORDER_TOKEN, { ...PAYMENT, status });
      changeOrder({ status });

      const page = await open();

      await page.waitForURL(`${browser.url}/pedido/${ORDER_TOKEN}`);
    },
  );

  it('ACOM-52 goes back to where the buyer was, and not to the payment page', async () => {
    api.payments.set(ORDER_TOKEN, { ...PAYMENT, status: 'in_preparation' });
    changeOrder({ status: 'in_preparation' });
    const page = await browser.openPage({ path: STORE });
    pages.push(page);
    await page.goto(`${browser.url}${PATH}`);
    await page.waitForURL(`${browser.url}/pedido/${ORDER_TOKEN}`);

    await page.goBack();

    await page.waitForURL(`${browser.url}${STORE}`);
  });

  it('ACOM-52 empties the cart on the way, when it is the first time the order is seen', async () => {
    const page = await open();
    await keepPurchase(page);
    api.payments.set(ORDER_TOKEN, { ...PAYMENT, status: 'in_preparation' });
    changeOrder({ status: 'in_preparation' });

    await page.reload();

    await page.waitForURL(`${browser.url}/pedido/${ORDER_TOKEN}`);
    await expect.poll(async () => (await readKept(page)).cart).toBe('{"version":1,"items":[]}');
    expect((await readKept(page)).customer).toBeNull();
  });

  it('ACOM-53 says that a simulated payment charged nothing', async () => {
    confirm();
    const page = await open();

    await findTitle(page).waitFor();

    expect(await read(page)).toContain(NOTICE);
  });

  it('PEDI-112 does not speak of a simulation for a real payment', async () => {
    api.payments.set(ORDER_TOKEN, { ...CONFIRMED, isSimulated: false });
    const page = await open();

    await findTitle(page).waitFor();

    expect(await read(page)).not.toContain('Pagamento simulado');
  });

  it('PEDI-112 stops asking once the order is confirmed', async () => {
    const page = await open(390, NOW);
    await findButton(page).waitFor();
    confirm();
    await page.clock.runFor(10_000);
    await findTitle(page).waitFor();
    const asked = api.received(ROUTE).length;

    await page.clock.runFor('01:00');
    await waitForReact(page);

    expect(api.received(ROUTE)).toHaveLength(asked);
  });

  it('PEDI-112 keeps the confirmation when an older answer arrives after it', async () => {
    const page = await open(390, NOW);
    await findButton(page).waitFor();
    const held: Route[] = [];
    await page.route(`**/order-links/${ORDER_TOKEN}/payment`, (route) => void held.push(route));
    await page.clock.runFor(10_000);
    await expect.poll(() => held.length).toBe(1);
    await findButton(page).click();
    await findTitle(page).waitFor();

    const answered = page.waitForResponse(`**/order-links/${ORDER_TOKEN}/payment`);
    await held[0]!.fulfill({ json: PAYMENT });
    await (await answered).finished();
    await waitForReact(page);

    expect(await findTitle(page).count()).toBe(1);
    expect(await findButton(page).count()).toBe(0);
  });

  it('PEDI-113 empties the cart and forgets the buyer, the time and the key', async () => {
    const page = await open();
    await keepPurchase(page);

    await findButton(page).click();

    await findTitle(page).waitFor();
    await expect
      .poll(() => readKept(page))
      .toEqual({ cart: '{"version":1,"items":[]}', choice: null, customer: null, key: null });
  });

  it('PEDI-113 does it too when the confirmation is found on opening', async () => {
    const page = await open();
    await keepPurchase(page);
    confirm();

    await page.reload();

    await findTitle(page).waitFor();
    await expect.poll(async () => (await readKept(page)).cart).toBe('{"version":1,"items":[]}');
    expect((await readKept(page)).customer).toBeNull();
  });

  it('PEDI-114 keeps the cart made after the order was shown as confirmed', async () => {
    confirm();
    const page = await open();
    await findTitle(page).waitFor();
    await keepPurchase(page);

    await page.reload();

    await findTitle(page).waitFor();
    await waitForReact(page);
    const kept = await readKept(page);
    expect(kept.cart).toContain(CART[0]!.name);
    expect(kept.choice).not.toBeNull();
    expect(kept.customer).not.toBeNull();
  });

  it.each([
    ['fails on the server', { status: 500, body: { code: 'INTERNAL_ERROR' } }],
    ['gets no answer', { status: 0, drop: true }],
    ['is refused', { status: 409, body: { code: 'ORDER_EXPIRED' } }],
  ])('PEDI-115 keeps the wait and says so when the approval %s', async (_, answer) => {
    api.answer(SIMULATE, answer);
    const page = await open();
    await keepPurchase(page);

    await findButton(page).click();

    await page.getByRole('alert').filter({ hasText: REFUSED }).waitFor();
    expect(await page.getByRole('heading', { name: 'Aguardando o pagamento' }).count()).toBe(1);
    expect((await readKept(page)).cart).toContain(CART[0]!.name);
    api.followContractOn(SIMULATE);
    await findButton(page).click();
    await findTitle(page).waitFor();
  });

  it.each([320, 390, 1280])('PEDI-112 fits the confirmation at %i px', async (width) => {
    const page = await open(width);
    await findButton(page).waitFor();
    await expectUsable(page, 'waiting');
    await tabTo(page, findButton(page));

    await page.keyboard.press('Enter');

    await findTitle(page).waitFor();
    await expectUsable(page, 'confirmed');
    await tabTo(page, page.getByRole('link', { name: 'Acompanhar pedido' }));
    await tabTo(page, page.getByRole('link', { name: 'Voltar para a loja' }));
  });
});

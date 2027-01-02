import type { Page, Route } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { CART, KEYS, STORE, TYPED } from './checkout-visit';
import { FakeApi } from './fake-api';
import { ORDER_TOKEN, PAYMENT, TRACKING } from './fake-orders';
import { SLUG } from './fake-storefront';

const PATH = `${STORE}/pagamento/${ORDER_TOKEN}`;
const ROUTE = `GET /api/v1/order-links/${ORDER_TOKEN}/payment`;
const EXPIRED = { ...PAYMENT, status: 'expired' as const, serverNow: '2027-05-06T16:33:00.000Z' };
const TITLE = 'Sua reserva de 20 minutos terminou';
const PURCHASE_KEY = 'florize:purchase-key:store-casa-jacinta';
// Of who receives, and what the card says. None of it may reach the browser.
const PRIVATE = ['Célia', 'Nogueira', 'Batel', 'Rua Fictícia', '41900000999', 'Feliz aniversário'];
const ORDER = {
  ...TRACKING,
  status: 'pending_payment' as const,
  history: [],
  // What the api does not send today must not pass either.
  message: PRIVATE[5],
  recipientPhone: PRIVATE[4],
  address: PRIVATE[3],
};

describe('the page of the payment', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.trackings.set(ORDER_TOKEN, ORDER);
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  interface Visit {
    width?: number;
    clockStoppedAt?: string;
    /** The tab that bought still has what was typed. */
    isSameTab?: boolean;
  }

  async function open({ width = 390, clockStoppedAt, isSameTab = false }: Visit = {}) {
    const page = await browser.openPage({
      path: isSameTab ? `${STORE}/carrinho` : PATH,
      width,
      clockStoppedAt,
    });
    pages.push(page);
    if (clockStoppedAt) await waitForReact(page);
    if (!isSameTab) return page;

    await page.evaluate(
      (entries) => entries.forEach(([key, text]) => sessionStorage.setItem(key!, text!)),
      [
        [KEYS.customer, JSON.stringify(TYPED)],
        [PURCHASE_KEY, JSON.stringify({ key: 'a-key', content: '{}' })],
      ],
    );
    await page.goto(`${browser.url}${PATH}`);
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

  const expire = () => api.payments.set(ORDER_TOKEN, { ...EXPIRED });
  const findTitle = (page: Page) => page.getByRole('heading', { name: TITLE });
  const read = async (page: Page) =>
    (await page.getByRole('main').innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');

  it('CHEC-118 shows the deadline in the time of the store and that it is simulated', async () => {
    const page = await open();

    const text = await read(page);
    expect(await page.title()).toBe('Pagamento');
    expect(await page.getByRole('img', { name: 'Etapa 3 de 3' }).count()).toBe(1);
    expect(text).toContain('Pague até 13h27');
    expect(text).toContain('R$ 326,00');
    expect(text).toContain('Pagamento simulado. Nada será cobrado.');
  });

  it('CHEC-40 waits with no deadline while there is no page of payment', async () => {
    api.answer(ROUTE, { status: 200, body: { ...PAYMENT, paymentEndsAt: null } });
    const page = await open();

    const text = await read(page);
    expect(text).toContain('Aguardando o pagamento');
    expect(text).toContain('R$ 326,00');
    expect(text).not.toContain('Pague até');
    expect(await page.getByRole('timer').count()).toBe(0);
  });

  it('CHEC-63 does not show the end while the server waits, whatever the clock says', async () => {
    const page = await open({ clockStoppedAt: '2027-05-06T16:12:00Z' });
    await page.getByRole('timer').waitFor();

    await page.clock.runFor('21:00');
    await expect.poll(() => page.getByRole('timer').innerText()).toContain('00:00');
    // The clock alone redraws only the countdown: the whole page is redrawn by an answer.
    const answered = page.waitForResponse(`**/order-links/${ORDER_TOKEN}/payment`);
    await page.clock.runFor(10_000);
    await (await answered).finished();
    await waitForReact(page);

    expect(await findTitle(page).count()).toBe(0);
  });

  it('CHEC-62 asks again every 10 seconds and shows the end once the server says it', async () => {
    const page = await open({ clockStoppedAt: '2027-05-06T16:12:00Z' });
    await page.getByRole('timer').waitFor();
    expire();

    await page.clock.runFor(10_000);

    await findTitle(page).waitFor();
    expect(await read(page)).toContain(
      'O pagamento não chegou até 13h32, então o horário voltou a ficar disponível. Nada foi cobrado.',
    );
    expect(await read(page)).toContain('Expirado');
  });

  it('CHEC-62 keeps the end when an older answer arrives after it', async () => {
    const page = await open({ clockStoppedAt: '2027-05-06T16:12:00Z' });
    await page.getByRole('timer').waitFor();
    // The first question stays without an answer until the second one is answered.
    const held: Route[] = [];
    await page.route(`**/order-links/${ORDER_TOKEN}/payment`, async (route) => {
      if (held.length === 0) held.push(route);
      else await route.fulfill({ json: EXPIRED });
    });
    await page.clock.runFor(10_000);
    await expect.poll(() => held.length).toBe(1);
    await page.clock.runFor(10_000);
    await findTitle(page).waitFor();

    const answered = page.waitForResponse(`**/order-links/${ORDER_TOKEN}/payment`);
    await held[0]!.fulfill({ json: PAYMENT });
    await (await answered).finished();
    await waitForReact(page);

    expect(await findTitle(page).count()).toBe(1);
    expect(await page.getByRole('timer').count()).toBe(0);
  });

  it('CHEC-62 keeps the last answer and offers another try when it cannot ask', async () => {
    const page = await open({ clockStoppedAt: '2027-05-06T16:12:00Z' });
    await page.getByRole('timer').waitFor();
    api.answer(ROUTE, { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } });

    await page.clock.runFor(10_000);

    await page.getByRole('alert').filter({ hasText: 'Não foi possível atualizar' }).waitFor();
    expect(await page.getByRole('timer').count()).toBe(1);
    expire();
    api.followContractOn(ROUTE);
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await findTitle(page).waitFor();
  });

  it('CHEC-64 goes to choose a time again with a new key and the data kept', async () => {
    expire();
    const page = await open({ isSameTab: true });

    await findTitle(page).waitFor();
    expect(await read(page)).toContain('Seu carrinho e os dados de entrega continuam salvos.');
    await expect
      .poll(() => page.evaluate((key) => sessionStorage.getItem(key), PURCHASE_KEY))
      .toBeNull();
    expect(await page.evaluate((key) => sessionStorage.getItem(key), KEYS.customer)).toContain(
      'Célia Nogueira',
    );
    await page.getByRole('link', { name: 'Escolher horário de novo' }).click();
    await page.waitForURL(`${browser.url}${STORE}/horario`);
  });

  it('CHEC-65 opens the cart with the same items', async () => {
    expire();
    const page = await open();
    await page.evaluate(
      ([key, text]) => localStorage.setItem(key!, text!),
      [KEYS.cart, JSON.stringify({ version: 1, items: CART })],
    );
    await page.reload();

    await page.getByRole('link', { name: 'Ver carrinho' }).click();

    await page.waitForURL(`${browser.url}${STORE}/carrinho`);
    await page.getByRole('heading', { name: CART[0]!.name }).waitFor();
    expect(await page.evaluate((key) => localStorage.getItem(key), KEYS.cart)).toContain(
      `"quantity":${CART[0]!.quantity}`,
    );
  });

  it('CHEC-112 does not say that the data are kept in a tab without them', async () => {
    expire();
    const page = await open();

    await findTitle(page).waitFor();

    expect(await read(page)).not.toContain('continuam salvos');
  });

  it('CHEC-62 does not let "e-mail" break at its hyphen', async () => {
    api.payments.set(ORDER_TOKEN, { ...EXPIRED, isSimulated: false });
    const page = await open({ width: 320 });

    await findTitle(page).waitFor();

    expect(await read(page)).toContain('avisar por e\u2011mail.');
  });

  it.each([
    [true, 0],
    [false, 1],
  ])(
    'CHEC-120 asks who expired, simulated %s, if they paid %i time(s)',
    async (simulated, times) => {
      api.payments.set(ORDER_TOKEN, { ...EXPIRED, isSimulated: simulated });

      const page = await open();

      await findTitle(page).waitFor();
      expect(await page.getByText('Já pagou?').count()).toBe(times);
      expect(await page.getByText('avisar por').count()).toBe(times);
    },
  );

  it('CHEC-115 opens with the store unpublished', async () => {
    api.stores.delete(SLUG);

    const page = await open();

    await page.getByRole('timer').waitFor();
  });

  const findSummary = (page: Page) => page.getByRole('heading', { level: 2, name: 'Pedido 1042' });

  it('MARC-63 shows the number, the arrangements, the day, the time and the values', async () => {
    const [first, second] = TRACKING.items;
    api.trackings.set(ORDER_TOKEN, { ...ORDER, items: [{ ...first!, quantity: 2 }, second!] });

    const page = await open({ width: 1280 });

    expect(await findSummary(page).count()).toBe(1);
    const lines = (await page.getByRole('main').getByRole('listitem').allInnerTexts()).map((line) =>
      line.replace(/\n+/g, ' | '),
    );
    expect(lines).toEqual([
      '2 × Buquê de astromélias | Com cartão',
      'Zínias do campo | Sem cartão',
    ]);
    const text = await read(page);
    expect(text).toContain('sex., 7 de maio, das 10h às 12h');
    expect(text).toMatch(/3 arranjos\s+R\$ 308,00\s+Entrega\s+R\$ 18,00\s+Total\s+R\$ 326,00/);
  });

  it('MARC-64 shows the names and the values kept with the order', async () => {
    const [first] = TRACKING.items;
    api.trackings.set(ORDER_TOKEN, {
      ...ORDER,
      items: [{ ...first!, productName: 'Nome de quando comprou' }],
      itemsTotalCents: 11100,
      deliveryFeeCents: 900,
      totalCents: 12000,
    });

    const page = await open();

    const text = await read(page);
    expect(text).toContain('Nome de quando comprou');
    expect(text).toMatch(/1 arranjo\s+R\$ 111,00\s+Entrega\s+R\$ 9,00\s+Total\s+R\$ 120,00/);
  });

  it('MARC-65 sends nothing of who receives, nor of the card, to the browser', async () => {
    const page = await browser.openPage({ path: '/healthz' });
    pages.push(page);
    const bodies: Promise<string>[] = [];
    page.on('response', (response) => void bodies.push(response.text().catch(() => '')));
    await page.goto(`${browser.url}${PATH}`, { waitUntil: 'networkidle' });
    await findSummary(page).waitFor();

    const received = [await page.content(), ...(await Promise.all(bodies))].join('\n');

    expect(received).toContain('Zínias do campo');
    expect(PRIVATE.filter((text) => received.includes(text))).toEqual([]);
  });

  it('MARC-66 leaves the fee out of a pickup', async () => {
    api.trackings.set(ORDER_TOKEN, {
      ...ORDER,
      fulfillment: 'pickup',
      neighborhood: null,
      deliveryFeeCents: 0,
      totalCents: 30800,
    });

    const page = await open();

    await findSummary(page).waitFor();
    expect(await read(page)).not.toMatch(/Entrega\s+R\$/);
  });

  it('MARC-67 takes the summary away when the reservation ends with the page open', async () => {
    const page = await open({ clockStoppedAt: '2027-05-06T16:12:00Z' });
    await page.getByRole('timer').waitFor();
    expect(await findSummary(page).count()).toBe(1);
    expire();

    await page.clock.runFor(10_000);

    await findTitle(page).waitFor();
    expect(await findSummary(page).count()).toBe(0);
    expect(await page.getByRole('main').getByRole('listitem').count()).toBe(0);
    expect(await page.getByRole('banner').innerText()).toContain('Casa Jacinta');
  });

  it.each([
    ['waits', () => {}],
    ['expired', expire],
  ])(
    'MARC-70 shows the name of the store without a link or a menu while it %s',
    async (_, arrange) => {
      arrange();

      const page = await open({ width: 1280 });

      const header = page.getByRole('banner');
      expect(await header.innerText()).toBe('Casa Jacinta');
      // The way back is only for a phone.
      expect(await header.getByRole('link').count()).toBe(0);
      expect(await header.getByRole('navigation').count()).toBe(0);
      expect(await page.getByRole('img', { name: 'Florize' }).count()).toBe(0);
    },
  );

  it('MARC-71 keeps the colour of an unpublished store', async () => {
    api.stores.delete(SLUG);
    api.trackings.set(ORDER_TOKEN, {
      ...ORDER,
      store: { ...TRACKING.store, phone: null, brandColor: 'leaf' },
    });

    const page = await open();

    await page.getByRole('timer').waitFor();
    expect(await page.locator('[data-brand="leaf"]').count()).toBe(1);
  });

  it('CHEC-70 answers 404 to a link that does not exist', async () => {
    const page = await browser.openPage({ path: `${STORE}/carrinho` });
    pages.push(page);

    const answer = await page.goto(`${browser.url}${STORE}/pagamento/another`);

    expect(answer!.status()).toBe(404);
  });

  it.each([320, 390, 1280])('CHEC-84 fits the wait and the end at %i px', async (width) => {
    const page = await open({ width });
    await page.getByRole('timer').waitFor();
    await expectUsable(page, 'waiting');

    expire();
    await page.reload();
    await findTitle(page).waitFor();
    await expectUsable(page, 'expired');
    await tabTo(page, page.getByRole('link', { name: 'Ver carrinho' }));
  });
});

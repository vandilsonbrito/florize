import { createHash, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentProvider, type CheckoutRequest } from '../src/payments/index.js';
import { createLinkToken } from '../src/shared/links/link-token.js';
import { FakePaymentProvider } from './fake-payment-provider.js';
import { NOW, OrdersApi } from './orders-api.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

const MINUTE = 60_000;
const after = (milliseconds: number) => new Date(NOW.getTime() + milliseconds);
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('the page of payment of an order', () => {
  const fake = new FakePaymentProvider();
  let shop: OrdersApi;
  let provider: PaymentProvider;

  beforeAll(async () => {
    shop = await OrdersApi.start();
    provider = shop.api.app.app.get(PaymentProvider);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    fake.reset();
    vi.spyOn(provider, 'createCheckout').mockImplementation((asked) => fake.createCheckout(asked));
    vi.spyOn(provider, 'cancel').mockImplementation((id) => fake.cancel(id));
    await shop.reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await shop?.api.stop();
  });

  const urlOf = ({ body }: { body: unknown }) => (body as { paymentUrl: string }).paymentUrl;
  const readPayments = () => shop.query('SELECT * FROM payments');
  const readCheckouts = () => shop.query('SELECT * FROM provider_checkouts');

  /** A purchase whose page did not open, with what repeats it. */
  async function buyWithoutPage() {
    const key = randomUUID();
    fake.opening = 'failure';
    const answer = await shop.buy(shop.purchase(), { key });
    fake.opening = 'created';
    expect(answer.status, answer.text).toBe(503);
    return () => shop.buy(shop.purchase(), { key });
  }

  /** Holds every request of a page until there are two, so that both are made. */
  function answerTwoTogether(): void {
    let release!: () => void;
    const both = new Promise<void>((resolve) => (release = resolve));
    let asked = 0;
    vi.spyOn(provider, 'createCheckout').mockImplementation(async (request: CheckoutRequest) => {
      const checkout = fake.createCheckout(request);
      asked += 1;
      if (asked === 2) release();
      await both;
      return checkout;
    });
  }

  it('CHEC-36 asks for the page only after the order and its places are saved', async () => {
    let saved: unknown;
    vi.spyOn(provider, 'createCheckout').mockImplementation(async (request) => {
      // Another connection, which sees only what was committed.
      saved = await shop.kept();
      return fake.createCheckout(request);
    });

    await shop.buy();

    expect(saved).toMatchObject({ orders: 1, reserved: 2 });
  });

  it('CHEC-37 CHEC-38 answers with the page, and keeps its address and its end', async () => {
    const answer = await shop.buy();

    expect(answer.status, answer.text).toBe(201);
    expect(answer.body).toEqual({ paymentUrl: 'https://pay.example.com/fake_1' });
    const [order] = await shop.query<{ id: string }>('SELECT id FROM orders');
    const token = createLinkToken(TEST_LINK_TOKEN_SECRET, 'order', order!.id);
    expect(fake.requests).toEqual([
      {
        amountCents: 32600,
        code: '1001',
        minutes: 15,
        returnUrl: `http://localhost:3000/loja/loja-a/pagamento/${token}`,
      },
    ]);
    expect(await shop.query(`SELECT encode(token_hash, 'hex') AS hash FROM order_links`)).toEqual([
      { hash: sha256(token) },
    ]);
    expect(await readPayments()).toMatchObject([
      {
        tenant_id: shop.stores.a,
        order_id: order!.id,
        amount_cents: 32600,
        status: 'pending',
        checkout_url: 'https://pay.example.com/fake_1',
        checkout_expires_at: after(15 * MINUTE),
      },
    ]);
    expect(await readCheckouts()).toEqual([
      { provider_checkout_id: 'fake_1', tenant_id: shop.stores.a, order_id: order!.id },
    ]);
  });

  it('CHEC-29 gives the same page to a repeated purchase, without asking for another', async () => {
    const key = randomUUID();
    const first = await shop.buy(shop.purchase(), { key });

    vi.setSystemTime(after(18 * MINUTE));
    const second = await shop.buy(shop.purchase(), { key });

    expect(second.body).toEqual(first.body);
    expect(fake.requests).toHaveLength(1);
  });

  it('CHEC-106 keeps the pages of two purchases of a buyer, both still to be paid', async () => {
    const first = await shop.buy();
    const second = await shop.buy();

    expect([first.status, second.status], second.text).toEqual([201, 201]);
    expect(urlOf(second)).not.toBe(urlOf(first));
    expect(fake.cancelled).toEqual([]);
    const open = { status: 'pending', checkout_expires_at: after(15 * MINUTE) };
    expect(await readPayments()).toMatchObject([open, open]);
    expect(
      (await readPayments())
        .map((payment) => (payment as { checkout_url: string }).checkout_url)
        .sort(),
    ).toEqual([urlOf(first), urlOf(second)].sort());
  });

  it('CHEC-40 answers 503 when the provider fails, and keeps the order and its places', async () => {
    fake.opening = 'failure';

    const answer = await shop.buy();

    expect(answer.status, answer.text).toBe(503);
    expect(answer.body).toEqual({
      code: 'PAYMENT_PROVIDER_UNAVAILABLE',
      message: expect.any(String),
    });
    expect(await shop.kept()).toMatchObject({ orders: 1, tasks: 1, reserved: 2 });
    expect(await readPayments()).toEqual([]);
    const [order] = await shop.query<{ id: string }>('SELECT id FROM orders');
    const token = createLinkToken(TEST_LINK_TOKEN_SECRET, 'order', order!.id);
    expect(shop.api.app.rawLogs()).not.toContain(token);
  });

  it('CHEC-40 gives up on a provider that is silent for 10 seconds', async () => {
    fake.opening = 'silence';
    const start = performance.now();

    const answer = await shop.buy();

    const waited = performance.now() - start;
    expect(answer.status, answer.text).toBe(503);
    expect(answer.body).toMatchObject({ code: 'PAYMENT_PROVIDER_UNAVAILABLE' });
    expect(waited).toBeGreaterThan(9_900);
    expect(waited).toBeLessThan(13_000);
    expect(await shop.kept()).toMatchObject({ orders: 1, reserved: 2 });
  });

  it('CHEC-38 CHEC-39 gives 11 minutes to a page made 4 minutes after the order', async () => {
    const repeat = await buyWithoutPage();

    vi.setSystemTime(after(4 * MINUTE));
    const answer = await repeat();

    expect(answer.status, answer.text).toBe(201);
    expect(fake.requests.at(-1)).toMatchObject({ code: '1001', minutes: 11 });
    expect(await readPayments()).toMatchObject([{ checkout_expires_at: after(15 * MINUTE) }]);
    expect(await shop.kept()).toMatchObject({ orders: 1, reserved: 2 });
  });

  it('CHEC-41 still makes the page 5 minutes after the order', async () => {
    const repeat = await buyWithoutPage();
    vi.setSystemTime(after(5 * MINUTE));

    const inTime = await repeat();

    expect(inTime.status, inTime.text).toBe(201);
    expect(fake.requests.at(-1)).toMatchObject({ minutes: 10 });
  });

  it('CHEC-42 makes no page after the first 5 minutes of the order', async () => {
    const repeat = await buyWithoutPage();
    vi.setSystemTime(after(5 * MINUTE + 1));

    const late = await repeat();

    expect(late.status, late.text).toBe(409);
    expect(late.body).toMatchObject({ code: 'ORDER_EXPIRED' });
    expect(fake.requests).toHaveLength(1);
  });

  it('CHEC-44 keeps one of two pages made at once, and cancels the other', async () => {
    const repeat = await buyWithoutPage();
    answerTwoTogether();

    const [first, second] = await Promise.all([repeat(), repeat()]);

    expect([first.status, second.status], second.text).toEqual([201, 201]);
    expect(second.body).toEqual(first.body);
    expect(await readPayments()).toMatchObject([{ checkout_url: urlOf(first) }]);
    expect(await readCheckouts()).toHaveLength(1);
    // The one that was kept is not the one cancelled.
    expect(fake.cancelled).toHaveLength(1);
    expect(urlOf(first)).not.toContain(fake.cancelled[0]);
  });

  it('CHEC-44 cancels the other page even when both have the same address', async () => {
    const repeat = await buyWithoutPage();
    answerTwoTogether();
    const created = fake.createCheckout.bind(fake);
    vi.spyOn(fake, 'createCheckout').mockImplementation(async (request) => ({
      ...(await created(request)),
      url: request.returnUrl,
    }));

    const [first, second] = await Promise.all([repeat(), repeat()]);

    expect(second.body).toEqual(first.body);
    expect(fake.cancelled).toHaveLength(1);
  });

  /** The order stops waiting while the provider makes its page. */
  function expireWhileOpening(): void {
    vi.spyOn(provider, 'createCheckout').mockImplementation(async (request) => {
      await shop.query(`UPDATE orders SET status = 'expired', holds_capacity = false`);
      return fake.createCheckout(request);
    });
  }

  it('CHEC-45 cancels the page of an order that is no longer waiting', async () => {
    expireWhileOpening();

    const answer = await shop.buy();

    expect(answer.status, answer.text).toBe(409);
    expect(answer.body).toEqual({ code: 'ORDER_EXPIRED', message: expect.any(String) });
    expect(fake.cancelled).toEqual(['fake_1']);
    expect(await readPayments()).toEqual([]);
    expect(await readCheckouts()).toEqual([]);
  });

  it('CHEC-45 answers the same when the provider does not cancel, and writes it down', async () => {
    expireWhileOpening();
    vi.spyOn(provider, 'cancel').mockRejectedValue(new Error('the provider failed'));

    const answer = await shop.buy();

    expect(answer.status, answer.text).toBe(409);
    await shop.api.app.waitForLog(({ msg }) => msg === 'checkout not cancelled');
  });

  it('CHEC-66 counts a purchase whose page did not open', async () => {
    await shop.setCapacity(30);
    fake.opening = 'failure';
    const ip = shop.newAddress();
    for (let i = 0; i < 5; i += 1)
      expect((await shop.buy(shop.purchase(), { ip })).status).toBe(503);
    fake.opening = 'created';
    for (let i = 0; i < 5; i += 1)
      expect((await shop.buy(shop.purchase(), { ip })).status).toBe(201);

    expect((await shop.buy(shop.purchase(), { ip })).status).toBe(429);
  });
});
